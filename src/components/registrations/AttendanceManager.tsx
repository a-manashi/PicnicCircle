'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import {
  CheckCircle,
  XCircle,
  AlertCircle,
  Loader2,
  Search,
  Download,
  Filter,
  UserCheck,
  UserX,
  Eye,
  Clock,
  Calendar,
  Users,
} from 'lucide-react';
import type { FamilyRegistrationWithParticipants, RegistrationParticipant, RegistrationStats } from '@/modules/registrations/types';

interface AttendanceManagerProps {
  picnicId: string;
  picnicTitle: string;
  picnicDate: string;
  registrations: FamilyRegistrationWithParticipants[];
  stats: RegistrationStats;
  onRefresh: () => void;
}

export function AttendanceManager({
  picnicId,
  picnicTitle,
  picnicDate,
  registrations,
  stats,
  onRefresh,
}: AttendanceManagerProps) {
  const [activeTab, setActiveTab] = useState<'overview' | 'attendance' | 'registrations'>('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedRegistration, setSelectedRegistration] = useState<FamilyRegistrationWithParticipants | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [isCheckingIn, setIsCheckingIn] = useState<string | null>(null);
  const [isCheckingOut, setIsCheckingOut] = useState<string | null>(null);

  // Filter registrations
  const filteredRegistrations = registrations.filter(reg => {
    const matchesSearch =
      reg.family_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      reg.registered_by_name?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'all' || reg.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const handleCheckIn = async (registrationId: string, participantId: string) => {
    setIsCheckingIn(participantId);
    try {
      const response = await fetch('/api/attendance/check-in', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ registration_id: registrationId, participant_id: participantId }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to check in');
      }

      onRefresh();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to check in');
    } finally {
      setIsCheckingIn(null);
    }
  };

  const handleCheckOut = async (registrationId: string, participantId: string) => {
    setIsCheckingOut(participantId);
    try {
      const response = await fetch('/api/attendance/check-out', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ registration_id: registrationId, participant_id: participantId }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to check out');
      }

      onRefresh();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to check out');
    } finally {
      setIsCheckingOut(null);
    }
  };

  const handleBulkCheckIn = async (registrationId: string, participantIds: string[]) => {
    for (const participantId of participantIds) {
      try {
        await fetch('/api/attendance/check-in', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ registration_id: registrationId, participant_id: participantId }),
        });
      } catch (err) {
        console.error('Failed to check in:', participantId, err);
      }
    }
    onRefresh();
  };

  const handleBulkCheckOut = async (registrationId: string, participantIds: string[]) => {
    for (const participantId of participantIds) {
      try {
        await fetch('/api/attendance/check-out', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ registration_id: registrationId, participant_id: participantId }),
        });
      } catch (err) {
        console.error('Failed to check out:', participantId, err);
      }
    }
    onRefresh();
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'CONFIRMED':
        return <Badge className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"><CheckCircle className="h-3 w-3 mr-1" /> Confirmed</Badge>;
      case 'DRAFT':
        return <Badge variant="secondary"><Clock className="h-3 w-3 mr-1" /> Draft</Badge>;
      case 'CANCELLED':
        return <Badge variant="destructive"><XCircle className="h-3 w-3 mr-1" /> Cancelled</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const getAttendanceBadge = (status: string) => {
    switch (status) {
      case 'CHECKED_IN':
        return <Badge className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"><UserCheck className="h-3 w-3 mr-1" /> Checked In</Badge>;
      case 'CHECKED_OUT':
        return <Badge className="bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200"><Clock className="h-3 w-3 mr-1" /> Checked Out</Badge>;
      case 'NOT_CHECKED_IN':
        return <Badge variant="outline"><UserX className="h-3 w-3 mr-1" /> Not Checked In</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">{picnicTitle}</h2>
          <p className="text-muted-foreground">
            <Calendar className="h-4 w-4 inline mr-1" />
            {picnicDate} · {stats.total_registrations} registrations · {stats.total_participants} participants
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={onRefresh} disabled={!!isCheckingIn || !!isCheckingOut}>
            <Loader2 className="h-4 w-4 mr-2" />
            Refresh
          </Button>
          <Button variant="outline">
            <Download className="h-4 w-4 mr-2" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* Stats Overview */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="overview">
            <Users className="h-4 w-4 mr-2" />
            Overview
          </TabsTrigger>
          <TabsTrigger value="attendance">
            <UserCheck className="h-4 w-4 mr-2" />
            Attendance
          </TabsTrigger>
          <TabsTrigger value="registrations">
            <Calendar className="h-4 w-4 mr-2" />
            Registrations
          </TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-4">
            <Card>
              <CardContent className="p-4">
                <p className="text-sm text-muted-foreground">Total Registrations</p>
                <p className="text-3xl font-bold">{stats.total_registrations}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-sm text-muted-foreground">Confirmed</p>
                <p className="text-3xl font-bold text-green-600">{stats.confirmed_registrations}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-sm text-muted-foreground">Draft</p>
                <p className="text-3xl font-bold text-yellow-600">{stats.draft_registrations}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-sm text-muted-foreground">Cancelled</p>
                <p className="text-3xl font-bold text-red-600">{stats.cancelled_registrations}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-sm text-muted-foreground">Total Participants</p>
                <p className="text-3xl font-bold">{stats.total_participants}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-sm text-muted-foreground">Adults</p>
                <p className="text-3xl font-bold">{stats.total_adults}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-sm text-muted-foreground">Children</p>
                <p className="text-3xl font-bold">{stats.total_children}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-sm text-muted-foreground">Checked In</p>
                <p className="text-3xl font-bold text-green-600">{stats.checked_in_count}</p>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <Card>
              <CardContent className="p-4">
                <p className="text-sm text-muted-foreground">Checked Out</p>
                <p className="text-3xl font-bold text-blue-600">{stats.checked_out_count}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-sm text-muted-foreground">Not Checked In</p>
                <p className="text-3xl font-bold text-gray-600">{stats.not_checked_in_count}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-sm text-muted-foreground">Attendance Rate</p>
                <p className="text-3xl font-bold">
                  {stats.total_participants > 0
                    ? `${Math.round((stats.checked_in_count / stats.total_participants) * 100)}%`
                    : '0%'}
                </p>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Attendance Tab */}
        <TabsContent value="attendance" className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <Input
                placeholder="Search families..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="max-w-xs"
              />
            </div>
            <Select value={statusFilter} onValueChange={(value) => { if (value) setStatusFilter(value); }}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="All Statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="CONFIRMED">Confirmed</SelectItem>
                <SelectItem value="DRAFT">Draft</SelectItem>
                <SelectItem value="CANCELLED">Cancelled</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {filteredRegistrations.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <AlertCircle className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground">No registrations found</p>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Family</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Adults</TableHead>
                        <TableHead>Children</TableHead>
                        <TableHead>Participants</TableHead>
                        <TableHead>Checked In</TableHead>
                        <TableHead>Checked Out</TableHead>
                        <TableHead>Pending</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredRegistrations.map(reg => (
                        <TableRow key={reg.id}>
                          <TableCell className="font-medium">{reg.family_name}</TableCell>
                          <TableCell>{getStatusBadge(reg.status)}</TableCell>
                          <TableCell>{reg.total_adults}</TableCell>
                          <TableCell>{reg.total_children}</TableCell>
                          <TableCell>{reg.participant_count || 0}</TableCell>
                          <TableCell>
                            <Badge className="bg-green-100 text-green-800">
                              {reg.checked_in_count || 0}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge className="bg-blue-100 text-blue-800">
                              {reg.checked_out_count || 0}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">
                              {(reg.participant_count || 0) - (reg.checked_in_count || 0) - (reg.checked_out_count || 0)}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-2">
                              {reg.status === 'CONFIRMED' && (
                                <>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => handleBulkCheckIn(reg.id, reg.participants?.filter(p => p.attendance_status === 'NOT_CHECKED_IN').map(p => p.id) || [])}
                                    disabled={!reg.participants?.some(p => p.attendance_status === 'NOT_CHECKED_IN')}
                                  >
                                    <UserCheck className="h-3 w-3 mr-1" />
                                    Check In All
                                  </Button>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => handleBulkCheckOut(reg.id, reg.participants?.filter(p => p.attendance_status === 'CHECKED_IN').map(p => p.id) || [])}
                                    disabled={!reg.participants?.some(p => p.attendance_status === 'CHECKED_IN')}
                                  >
                                    <UserX className="h-3 w-3 mr-1" />
                                    Check Out All
                                  </Button>
                                </>
                              )}
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setSelectedRegistration(reg);
                                  setShowDetails(true);
                                }}
                              >
                                <Eye className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Registrations Tab */}
        <TabsContent value="registrations" className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <Input
                placeholder="Search families..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="max-w-xs"
              />
            </div>
            <Select value={statusFilter} onValueChange={(value) => { if (value) setStatusFilter(value); }}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="All Statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="CONFIRMED">Confirmed</SelectItem>
                <SelectItem value="DRAFT">Draft</SelectItem>
                <SelectItem value="CANCELLED">Cancelled</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {filteredRegistrations.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <AlertCircle className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground">No registrations found</p>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Family</TableHead>
                        <TableHead>Registered By</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Adults</TableHead>
                        <TableHead>Children</TableHead>
                        <TableHead>Created</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredRegistrations.map(reg => (
                        <TableRow key={reg.id}>
                          <TableCell className="font-medium">{reg.family_name}</TableCell>
                          <TableCell>{reg.registered_by_name}</TableCell>
                          <TableCell>{getStatusBadge(reg.status)}</TableCell>
                          <TableCell>{reg.total_adults}</TableCell>
                          <TableCell>{reg.total_children}</TableCell>
                          <TableCell>{new Date(reg.created_at).toLocaleDateString()}</TableCell>
                          <TableCell className="text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setSelectedRegistration(reg);
                                setShowDetails(true);
                              }}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}