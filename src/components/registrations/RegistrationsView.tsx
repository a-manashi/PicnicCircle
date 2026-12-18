'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Calendar, Users, Clock, AlertCircle, CheckCircle, XCircle, Plus, Eye, Loader2, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { format, parseISO } from 'date-fns';
import { RegistrationForm } from './RegistrationForm';
import type { FamilyRegistrationWithParticipants, FamilyMemberWithProfile } from '@/modules/registrations/types';
import type { FamilyMember, PicnicRegistration } from '@/lib/supabase/types';

interface Picnic {
  id: string;
  name: string;
  description: string | null;
  location: string | null;
  start_date: string;
  end_date: string | null;
  timezone: string;
  status: string;
  max_attendees: number | null;
  requires_rsvp: boolean;
  rsvp_deadline: string | null;
  family: {
    id: string;
    name: string;
  };
}

interface RegistrationsViewProps {
  picnic: Picnic;
  registrations: FamilyRegistrationWithParticipants[];
  userId: string;
}

const STATUS_BADGES: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  DRAFT: 'outline',
  CONFIRMED: 'default',
  CANCELLED: 'destructive',
};

const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Draft',
  CONFIRMED: 'Confirmed',
  CANCELLED: 'Cancelled',
};

export function RegistrationsView({ picnic, registrations, userId }: RegistrationsViewProps) {
  const [activeTab, setActiveTab] = useState<'my' | 'all'>('my');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingRegistration, setEditingRegistration] = useState<FamilyRegistrationWithParticipants | null>(null);
  const [viewingRegistration, setViewingRegistration] = useState<FamilyRegistrationWithParticipants | null>(null);

  // Filter registrations for current user's family
  const myRegistrations = registrations.filter(reg => reg.registered_by === userId);
  const otherRegistrations = registrations.filter(reg => reg.registered_by !== userId);

  const formatDate = (dateStr: string) => {
    try {
      return format(parseISO(dateStr), 'EEEE, MMMM d, yyyy \'at\' h:mm a');
    } catch {
      return dateStr;
    }
  };

  const formatShortDate = (dateStr: string) => {
    try {
      return format(parseISO(dateStr), 'MMM d, yyyy');
    } catch {
      return dateStr;
    }
  };

  const getStatusBadge = (status: string) => {
    return (
      <Badge variant={STATUS_BADGES[status] || 'default'} className="capitalize text-sm">
        {STATUS_LABELS[status] || status}
      </Badge>
    );
  };

  const isPast = new Date(picnic.start_date) < new Date();
  const canRegister = picnic.status === 'PUBLISHED' && !isPast &&
    (!picnic.rsvp_deadline || new Date(picnic.rsvp_deadline) > new Date());

  const hasActiveRegistration = myRegistrations.some(r => r.status === 'CONFIRMED' || r.status === 'DRAFT');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <Link href={`/dashboard/picnics/${picnic.id}`} className="text-sm text-muted-foreground hover:underline mb-2 inline-block">
            ← Back to Picnic
          </Link>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-3xl font-bold tracking-tight">{picnic.name}</h1>
            <Badge variant={picnic.status === 'PUBLISHED' ? 'default' : picnic.status === 'DRAFT' ? 'outline' : 'destructive'} className="capitalize">
              {picnic.status.toLowerCase()}
            </Badge>
          </div>
          <p className="text-muted-foreground mt-1">{picnic.family.name} · Family Registrations</p>
        </div>
        <div className="flex items-center gap-2">
          {canRegister && !hasActiveRegistration && (
            <Button onClick={() => setShowCreateForm(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Register Family
            </Button>
          )}
        </div>
      </div>

      {/* Picnic Details */}
      <Card>
        <CardContent className="space-y-4">
          <div className="flex items-start gap-4">
            <Calendar className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-sm text-muted-foreground">Date & Time</p>
              <p className="font-medium">{formatDate(picnic.start_date)}</p>
              {picnic.end_date && (
                <p className="text-sm text-muted-foreground">Ends: {formatDate(picnic.end_date)}</p>
              )}
              <p className="text-sm text-muted-foreground">Timezone: {picnic.timezone}</p>
            </div>
          </div>

          {picnic.location && (
            <div className="flex items-start gap-4">
              <MapPin className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-sm text-muted-foreground">Location</p>
                <p className="font-medium">{picnic.location}</p>
              </div>
            </div>
          )}

          {picnic.rsvp_deadline && (
            <div className="flex items-start gap-4">
              <Clock className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-sm text-muted-foreground">Registration Deadline</p>
                <p className="font-medium text-amber-600">{formatDate(picnic.rsvp_deadline)}</p>
              </div>
            </div>
          )}

          <div className="flex items-start gap-4">
            <Users className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-sm text-muted-foreground">Status</p>
              <p className="font-medium">
                {hasActiveRegistration ? 'You have an active registration' : 'No active registration'}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="my">
            <Users className="h-4 w-4 mr-2" />
            My Registrations
          </TabsTrigger>
          <TabsTrigger value="all">
            <Eye className="h-4 w-4 mr-2" />
            All Registrations
          </TabsTrigger>
        </TabsList>

        {/* My Registrations Tab */}
        <TabsContent value="my" className="space-y-4">
          {myRegistrations.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <AlertCircle className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium mb-2">No registrations yet</h3>
                <p className="text-muted-foreground mb-4">
                  You haven't registered your family for this picnic yet.
                </p>
                {canRegister && (
                  <Button onClick={() => setShowCreateForm(true)}>
                    <Plus className="h-4 w-4 mr-2" />
                    Create Registration
                  </Button>
                )}
                {!canRegister && (
                  <p className="text-muted-foreground">
                    Registration is not currently open for this picnic.
                  </p>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {myRegistrations.map(reg => (
                <Card key={reg.id}>
                  <CardContent className="p-4">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                      <div className="flex items-center gap-4">
                        <div className="p-3 bg-primary/10 rounded-lg">
                          <Users className="h-6 w-6 text-primary" />
                        </div>
                        <div>
                          <p className="font-medium">{reg.family_name}</p>
                          <p className="text-sm text-muted-foreground">
                            {reg.total_adults} adults, {reg.total_children} children · {reg.participant_count || 0} participants
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        {getStatusBadge(reg.status)}
                        <div className="flex gap-2">
                          {reg.status === 'DRAFT' && (
                            <>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setEditingRegistration(reg)}
                              >
                                Edit
                              </Button>
                              <Button
                                variant="default"
                                size="sm"
                                onClick={() => setEditingRegistration(reg)}
                              >
                                <CheckCircle className="h-3 w-3 mr-1" />
                                Confirm
                              </Button>
                            </>
                          )}
                          {reg.status === 'CONFIRMED' && (
                            <>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setEditingRegistration(reg)}
                              >
                                Edit
                              </Button>
                              <Button
                                variant="destructive"
                                size="sm"
                                onClick={() => setEditingRegistration(reg)}
                              >
                                <XCircle className="h-3 w-3 mr-1" />
                                Cancel
                              </Button>
                            </>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setViewingRegistration(reg)}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </div>

                    {reg.dietary_notes && (
                      <div className="mt-3 p-3 bg-muted/50 rounded-lg">
                        <p className="text-sm text-muted-foreground">Dietary notes: {reg.dietary_notes}</p>
                      </div>
                    )}

                    {reg.transport_needed && (
                      <div className="mt-2 flex items-center gap-2 text-sm text-blue-600">
                        <span>🚌</span> Transport needed
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* All Registrations Tab */}
        <TabsContent value="all" className="space-y-4">
          {registrations.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <AlertCircle className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium mb-2">No registrations yet</h3>
                <p className="text-muted-foreground">No families have registered for this picnic.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {registrations.map(reg => (
                <Card key={reg.id}>
                  <CardContent className="p-4">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                      <div className="flex items-center gap-4">
                        <div className="p-3 bg-primary/10 rounded-lg">
                          <Users className="h-6 w-6 text-primary" />
                        </div>
                        <div>
                          <p className="font-medium">{reg.family_name}</p>
                          <p className="text-sm text-muted-foreground">
                            {reg.total_adults} adults, {reg.total_children} children · {reg.participant_count || 0} participants
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        {getStatusBadge(reg.status)}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setViewingRegistration(reg)}
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Create/Edit Registration Dialog */}
      {showCreateForm && (
        <Dialog open={showCreateForm} onOpenChange={setShowCreateForm}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Register Family for {picnic.name}</DialogTitle>
              <DialogDescription>
                Select family members to attend and provide any special requirements.
              </DialogDescription>
            </DialogHeader>
            <RegistrationForm
              picnicId={picnic.id}
              picnicTitle={picnic.name}
              picnicDate={formatDate(picnic.start_date)}
              picnicTime={picnic.start_date ? format(parseISO(picnic.start_date), 'h:mm a') : ''}
              requiresRsvp={picnic.requires_rsvp}
              rsvpDeadline={picnic.rsvp_deadline || undefined}
              maxAttendees={picnic.max_attendees ?? undefined}
              picnicVenue={picnic.location || undefined}
              familyId={picnic.family.id}
              familyMembers={[]} // Will be fetched by the form
              onSuccess={() => {
                setShowCreateForm(false);
                window.location.reload();
              }}
              onClose={() => setShowCreateForm(false)}
            />
          </DialogContent>
        </Dialog>
      )}

      {/* Edit Registration Dialog */}
      {editingRegistration && (
        <Dialog open={!!editingRegistration} onOpenChange={(open) => !open && setEditingRegistration(null)}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Edit Registration</DialogTitle>
              <DialogDescription>
                Update your family's registration details.
              </DialogDescription>
            </DialogHeader>
            <RegistrationForm
              picnicId={picnic.id}
              picnicTitle={picnic.name}
              picnicDate={formatDate(picnic.start_date)}
              picnicTime={picnic.start_date ? format(parseISO(picnic.start_date), 'h:mm a') : ''}
              requiresRsvp={picnic.requires_rsvp}
              rsvpDeadline={picnic.rsvp_deadline || undefined}
              maxAttendees={picnic.max_attendees ?? undefined}
              picnicVenue={picnic.location || undefined}
              familyId={picnic.family.id}
              familyMembers={[]} // Will be fetched by the form
              existingRegistration={editingRegistration}
              onSuccess={() => {
                setEditingRegistration(null);
                window.location.reload();
              }}
              onClose={() => setEditingRegistration(null)}
            />
          </DialogContent>
        </Dialog>
      )}

      {/* View Registration Dialog */}
      {viewingRegistration && (
        <Dialog open={!!viewingRegistration} onOpenChange={(open) => !open && setViewingRegistration(null)}>
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Registration Details</DialogTitle>
              <DialogDescription>
                {viewingRegistration.family_name} · {STATUS_LABELS[viewingRegistration.status] || viewingRegistration.status}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Family</p>
                  <p className="font-medium">{viewingRegistration.family_name}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Status</p>
                  <p className="font-medium">{getStatusBadge(viewingRegistration.status)}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Adults</p>
                  <p className="font-medium">{viewingRegistration.total_adults}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Children</p>
                  <p className="font-medium">{viewingRegistration.total_children}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Participants</p>
                  <p className="font-medium">{viewingRegistration.participant_count || 0}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Checked In</p>
                  <p className="font-medium text-green-600">{viewingRegistration.checked_in_count || 0}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Created</p>
                  <p className="font-medium">{formatShortDate(viewingRegistration.created_at)}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Registered By</p>
                  <p className="font-medium">{viewingRegistration.registered_by_name}</p>
                </div>
              </div>

              {viewingRegistration.dietary_notes && (
                <div className="p-3 bg-muted/50 rounded-lg">
                  <p className="text-sm text-muted-foreground">Dietary Notes</p>
                  <p>{viewingRegistration.dietary_notes}</p>
                </div>
              )}

              {viewingRegistration.transport_needed && (
                <div className="flex items-center gap-2 text-sm text-blue-600">
                  <span>🚌</span> Transport needed
                </div>
              )}

              {viewingRegistration.special_requests && (
                <div className="p-3 bg-muted/50 rounded-lg">
                  <p className="text-sm text-muted-foreground">Special Requests</p>
                  <p>{viewingRegistration.special_requests}</p>
                </div>
              )}

              {viewingRegistration.participants && viewingRegistration.participants.length > 0 && (
                <div>
                  <h4 className="font-medium mb-2">Participants</h4>
                  <div className="space-y-2">
                    {viewingRegistration.participants.map(p => (
                      <div key={p.id} className="flex items-center justify-between p-3 border rounded-lg">
                        <div className="flex items-center gap-3">
                          <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
                            <span className="text-primary font-medium text-sm">
                              {p.member_full_name?.charAt(0).toUpperCase() || '?'}
                            </span>
                          </div>
                          <div>
                            <p className="font-medium">{p.member_full_name || 'Unknown'}</p>
                            <p className="text-sm text-muted-foreground">
                              {p.role} · {p.member_role || 'MEMBER'}
                            </p>
                          </div>
                        </div>
                        <Badge variant="outline">
                          {p.attendance_status.replace('_', ' ')}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={() => setViewingRegistration(null)}>
                Close
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}