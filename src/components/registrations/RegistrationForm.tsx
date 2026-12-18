'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from '@/components/ui/dialog';
import { CheckCircle, XCircle, AlertCircle, Loader2, Users, Utensils, Car, Calendar, Clock, MapPin } from 'lucide-react';
import type { FamilyRegistrationWithParticipants, FamilyMemberWithProfile } from '@/modules/registrations/types';

interface RegistrationFormProps {
  picnicId: string;
  picnicTitle: string;
  picnicDate: string;
  picnicTime: string;
  picnicVenue?: string;
  rsvpDeadline?: string;
  requiresRsvp: boolean;
  maxAttendees?: number;
  familyId: string;
  familyMembers: FamilyMemberWithProfile[];
  existingRegistration?: FamilyRegistrationWithParticipants | null;
  onClose?: () => void;
  onSuccess?: () => void;
}

export function RegistrationForm({
  picnicId,
  picnicTitle,
  picnicDate,
  picnicTime,
  picnicVenue,
  rsvpDeadline,
  requiresRsvp,
  maxAttendees,
  familyId,
  familyMembers,
  existingRegistration,
  onClose,
  onSuccess,
}: RegistrationFormProps) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [dietaryNotes, setDietaryNotes] = useState('');
  const [transportNeeded, setTransportNeeded] = useState(false);
  const [specialRequests, setSpecialRequests] = useState('');
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Initialize from existing registration
  useEffect(() => {
    if (existingRegistration) {
      setSelectedMembers(existingRegistration.participants?.map(p => p.family_member_id) || []);
      setDietaryNotes(existingRegistration.dietary_notes || '');
      setTransportNeeded(existingRegistration.transport_needed || false);
      setSpecialRequests(existingRegistration.special_requests || '');
    } else {
      // Pre-select all family members by default
      setSelectedMembers(familyMembers.map(m => m.id));
    }
  }, [existingRegistration, familyMembers]);

  const isDraft = existingRegistration?.status === 'DRAFT';
  const isConfirmed = existingRegistration?.status === 'CONFIRMED';
  const isCancelled = existingRegistration?.status === 'CANCELLED';

  const adultsCount = familyMembers.filter(m =>
    selectedMembers.includes(m.id) && ['HEAD', 'SPOUSE'].includes(m.role)
  ).length;

  const childrenCount = familyMembers.filter(m =>
    selectedMembers.includes(m.id) && ['CHILD', 'DEPENDENT'].includes(m.role)
  ).length;

  const totalParticipants = selectedMembers.length;
  const canSubmit = totalParticipants > 0;
  const canConfirm = isDraft && totalParticipants > 0;

  const handleSubmit = async (confirm = false) => {
    setError(null);
    setIsSubmitting(true);

    try {
      if (!existingRegistration) {
        // Create new registration
        const response = await fetch('/api/registrations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            picnic_id: picnicId,
            family_id: familyId,
            total_adults: adultsCount,
            total_children: childrenCount,
            dietary_notes: dietaryNotes,
            transport_needed: transportNeeded,
            special_requests: specialRequests,
            participant_ids: selectedMembers,
          }),
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || 'Failed to create registration');
        }

        if (confirm) {
          // Auto-confirm
          const confirmResponse = await fetch(`/api/registrations/${data.registrationId}/confirm`, {
            method: 'POST',
          });

          if (!confirmResponse.ok) {
            const confirmData = await confirmResponse.json();
            throw new Error(confirmData.error || 'Failed to confirm registration');
          }
        }

        setSuccess('Registration created successfully!');
        onSuccess?.();
      } else if (isDraft) {
        // Update existing draft registration
        const response = await fetch(`/api/registrations/${existingRegistration.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            total_adults: adultsCount,
            total_children: childrenCount,
            dietary_notes: dietaryNotes,
            transport_needed: transportNeeded,
            special_requests: specialRequests,
          }),
        });

        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.error || 'Failed to update registration');
        }

        // Update participants
        const currentParticipantIds = existingRegistration.participants?.map(p => p.family_member_id) || [];

        // Add new participants
        for (const memberId of selectedMembers) {
          if (!currentParticipantIds.includes(memberId)) {
            await fetch('/api/registration-participants', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                registration_id: existingRegistration.id,
                family_member_id: memberId,
              }),
            });
          }
        }

        // Remove unselected participants
        for (const participant of existingRegistration.participants || []) {
          if (!selectedMembers.includes(participant.family_member_id)) {
            await fetch(`/api/registration-participants/${participant.id}`, {
              method: 'DELETE',
            });
          }
        }

        if (confirm) {
          const confirmResponse = await fetch(`/api/registrations/${existingRegistration.id}/confirm`, {
            method: 'POST',
          });

          if (!confirmResponse.ok) {
            const confirmData = await confirmResponse.json();
            throw new Error(confirmData.error || 'Failed to confirm registration');
          }
        }

        setSuccess('Registration updated successfully!');
        onSuccess?.();
      }

      // Refresh page after short delay
      setTimeout(() => {
        router.refresh();
        onClose?.();
      }, 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setIsSubmitting(false);
      setIsConfirming(false);
    }
  };

  const handleCancel = async () => {
    if (!existingRegistration || isCancelled) return;

    const reason = prompt('Please provide a reason for cancellation:');
    if (!reason) return;

    setError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch(`/api/registrations/${existingRegistration.id}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to cancel registration');
      }

      setSuccess('Registration cancelled');
      setTimeout(() => {
        router.refresh();
        onClose?.();
      }, 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleMember = (memberId: string) => {
    setSelectedMembers(prev =>
      prev.includes(memberId)
        ? prev.filter(id => id !== memberId)
        : [...prev, memberId]
    );
  };

  const isDeadlinePassed = rsvpDeadline ? new Date(rsvpDeadline) < new Date() : false;

  return (
    <Card className="w-full max-w-2xl">
      <CardHeader>
        <div className="flex items-start justify-between">
          <div>
            <CardTitle className="text-lg">{picnicTitle}</CardTitle>
            <div className="flex items-center gap-4 text-sm text-muted-foreground mt-1">
              <span className="flex items-center gap-1">
                <Calendar className="h-4 w-4" />
                {picnicDate}
              </span>
              <span className="flex items-center gap-1">
                <Clock className="h-4 w-4" />
                {picnicTime}
              </span>
              {picnicVenue && (
                <span className="flex items-center gap-1">
                  <MapPin className="h-4 w-4" />
                  {picnicVenue}
                </span>
              )}
            </div>
          </div>
          {existingRegistration && (
            <Badge variant={
              isConfirmed ? 'default' :
              isDraft ? 'secondary' :
              'destructive'
            }>
              {existingRegistration.status}
            </Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {error && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {success && (
          <Alert className="border-green-500/50 bg-green-500/10 text-green-900 dark:text-green-100">
            <CheckCircle className="h-4 w-4" />
            <AlertDescription>{success}</AlertDescription>
          </Alert>
        )}

        {rsvpDeadline && isDeadlinePassed && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              RSVP deadline has passed ({new Date(rsvpDeadline).toLocaleDateString()}).
              You can no longer register or modify your registration.
            </AlertDescription>
          </Alert>
        )}

        {/* Participant Selection */}
        <div>
          <h3 className="font-medium mb-3 flex items-center gap-2">
            <Users className="h-5 w-5" />
            Select Attendees ({totalParticipants} selected)
          </h3>
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {familyMembers.map(member => (
              <label
                key={member.id}
                className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                  selectedMembers.includes(member.id)
                    ? 'border-primary bg-primary/5'
                    : 'border-border hover:border-primary/50'
                }`}
              >
                <input
                  type="checkbox"
                  checked={selectedMembers.includes(member.id)}
                  onChange={() => toggleMember(member.id)}
                  className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                  disabled={isConfirmed || isCancelled || isDeadlinePassed}
                />
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{member.profile.full_name}</span>
                    <Badge variant="outline" className="text-xs">
                      {member.role}
                    </Badge>
                    {member.role === 'HEAD' && (
                      <Badge variant="secondary" className="text-xs">Primary</Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">{member.profile.id === member.id ? 'Account holder' : 'Family member'}</p>
                </div>
              </label>
            ))}
          </div>

          {totalParticipants === 0 && !isConfirmed && !isCancelled && (
            <Alert variant="destructive" className="mt-2">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>Please select at least one attendee</AlertDescription>
            </Alert>
          )}
        </div>

        <Separator />

        {/* Summary */}
        <div className="grid grid-cols-2 gap-4 p-4 bg-muted/50 rounded-lg">
          <div className="text-center">
            <p className="text-2xl font-bold text-primary">{adultsCount}</p>
            <p className="text-sm text-muted-foreground">Adults</p>
          </div>
          <div className="text-center">
            <p className="text-2xl font-bold text-primary">{childrenCount}</p>
            <p className="text-sm text-muted-foreground">Children</p>
          </div>
        </div>

        {/* Additional Details */}
        <div className="space-y-4">
          <div>
            <Label htmlFor="dietary_notes">Dietary Requirements</Label>
            <Textarea
              id="dietary_notes"
              value={dietaryNotes}
              onChange={(e) => setDietaryNotes(e.target.value)}
              placeholder="Any allergies, dietary restrictions, or food preferences..."
              rows={3}
              disabled={isConfirmed || isCancelled || isDeadlinePassed}
            />
          </div>

          <div>
            <Label htmlFor="special_requests">Special Requests</Label>
            <Textarea
              id="special_requests"
              value={specialRequests}
              onChange={(e) => setSpecialRequests(e.target.value)}
              placeholder="Any special accommodations or requests..."
              rows={3}
              disabled={isConfirmed || isCancelled || isDeadlinePassed}
            />
          </div>

          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              id="transport_needed"
              checked={transportNeeded}
              onChange={(e) => setTransportNeeded(e.target.checked)}
              className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
              disabled={isConfirmed || isCancelled || isDeadlinePassed}
            />
            <Label htmlFor="transport_needed" className="cursor-pointer">
              <Car className="h-4 w-4 inline mr-2" />
              Transport assistance needed
            </Label>
          </div>
        </div>

        <Separator />

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          {isCancelled && (
            <Button variant="outline" className="flex-1" disabled>
              <XCircle className="h-4 w-4 mr-2" />
              Cancelled
            </Button>
          )}

          {isConfirmed && (
            <Button variant="default" className="flex-1" disabled>
              <CheckCircle className="h-4 w-4 mr-2" />
              Confirmed
            </Button>
          )}

          {isDraft && (
            <>
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => handleSubmit(false)}
                disabled={isSubmitting || !canSubmit || isDeadlinePassed}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Saving...
                  </>
                ) : (
                  'Save as Draft'
                )}
              </Button>
              <Button
                variant="default"
                className="flex-1"
                onClick={() => handleSubmit(true)}
                disabled={isSubmitting || isConfirming || !canConfirm || isDeadlinePassed}
              >
                {isConfirming ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Confirming...
                  </>
                ) : (
                  <>
                    <CheckCircle className="h-4 w-4 mr-2" />
                    Confirm Registration
                  </>
                )}
              </Button>
            </>
          )}

          {!existingRegistration && (
            <>
              <Button
                variant="default"
                className="flex-1"
                onClick={() => handleSubmit(true)}
                disabled={isSubmitting || isConfirming || !canSubmit || isDeadlinePassed}
              >
                {isConfirming ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Creating...
                  </>
                ) : (
                  <>
                    <CheckCircle className="h-4 w-4 mr-2" />
                    Create & Confirm
                  </>
                )}
              </Button>
            </>
          )}

          {existingRegistration && !isCancelled && !isConfirmed && (
            <Button
              variant="destructive"
              onClick={handleCancel}
              disabled={isSubmitting || isDeadlinePassed}
              className="flex-1"
            >
              <XCircle className="h-4 w-4 mr-2" />
              Cancel Registration
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}