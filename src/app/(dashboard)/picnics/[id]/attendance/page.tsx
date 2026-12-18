import { Suspense } from 'react';
import { Calendar, Users, Loader2, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { AttendanceManager } from '@/components/registrations/AttendanceManager';
import { createClient } from '@/lib/supabase/server';
import { getPicnicById } from '@/modules/picnics/actions';
import { getFamilyRegistrationsForPicnic, getPicnicRegistrationStats } from '@/modules/registrations/queries';

interface PageProps {
  params: Promise<{ id: string }>;
}

async function getPicnicData(picnicId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const picnicResult = await getPicnicById(picnicId);
  if (picnicResult.error || !picnicResult.data) return null;

  const registrations = await getFamilyRegistrationsForPicnic(picnicId, user.id);
  const stats = await getPicnicRegistrationStats(picnicId, user.id);

  return { picnic: picnicResult.data, userId: user.id, registrations, stats };
}

export default async function AttendancePage({ params }: PageProps) {
  const { id: picnicId } = await params;
  const data = await getPicnicData(picnicId);

  if (!data) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <p className="text-muted-foreground">Please log in to view attendance.</p>
        </div>
      </div>
    );
  }

  const { picnic, registrations, stats } = data;

  const STATUS_BADGES: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
    DRAFT: 'outline',
    PUBLISHED: 'default',
    COMPLETED: 'secondary',
    CANCELLED: 'destructive',
  };

  const formatDate = (dateStr: string) => {
    try {
      return new Date(dateStr).toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <Button variant="ghost" size="sm" className="text-sm text-muted-foreground hover:underline mb-2">
            ← Back to Picnic
          </Button>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-3xl font-bold tracking-tight">{picnic.name}</h1>
            <Badge variant={STATUS_BADGES[picnic.status] || 'default'} className="capitalize">
              {picnic.status.toLowerCase()}
            </Badge>
          </div>
          <p className="text-muted-foreground mt-1">{picnic.family.name} · Attendance Management</p>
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
                <p className="text-sm text-muted-foreground">Ends: {new Date(picnic.end_date).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</p>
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

          <div className="flex items-start gap-4">
            <Users className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-sm text-muted-foreground">Registration</p>
              <p className="font-medium">
                {picnic.requires_rsvp ? 'RSVP Required' : 'Open Attendance'}
                {picnic.rsvp_deadline && (
                  <>
                    {' · Deadline: '}
                    <span className="text-amber-600">
                      {new Date(picnic.rsvp_deadline).toLocaleDateString()}
                    </span>
                  </>
                )}
              </p>
            </div>
          </div>

          {picnic.max_attendees && (
            <div className="flex items-start gap-4">
              <Users className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-sm text-muted-foreground">Max Attendees</p>
                <p className="font-medium">{picnic.max_attendees}</p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Attendance Manager - wrapped in Suspense for client component */}
      <Suspense fallback={
        <Card>
          <CardContent className="py-12 text-center">
            <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary mb-4" />
            <p className="text-muted-foreground">Loading attendance data...</p>
          </CardContent>
        </Card>
      }>
        <AttendanceManager
          picnicId={picnicId}
          picnicTitle={picnic.name}
          picnicDate={formatDate(picnic.start_date)}
          registrations={registrations}
          stats={stats}
          onRefresh={() => window.location.reload()}
        />
      </Suspense>
    </div>
  );
}