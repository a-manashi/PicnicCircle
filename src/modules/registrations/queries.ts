import { createClient } from '@/lib/supabase/server';
import type {
  PicnicRegistration,
  RegistrationParticipant,
  FamilyRegistrationWithParticipants,
  RegistrationStats,
  CreateRegistrationInput,
  UpdateRegistrationInput,
  AddParticipantInput,
  CheckInParticipantInput,
  CheckOutParticipantInput,
  CancelRegistrationInput,
  ConfirmRegistrationInput,
  GetRegistrationsFilter,
  AttendanceLogEntry,
  FamilyMemberWithProfile,
} from './types';
import type { ListRegistrationsQuery } from './validations';

/**
 * Create a family registration with participants
 */
export async function createFamilyRegistration(
  input: CreateRegistrationInput,
  userId: string
): Promise<string> {
  const supabase = await createClient();

  const { data, error } = await supabase.rpc('create_family_registration', {
    p_picnic_id: input.picnic_id,
    p_family_id: input.family_id,
    p_registered_by: userId,
    p_total_adults: input.total_adults,
    p_total_children: input.total_children,
    p_dietary_notes: input.dietary_notes,
    p_transport_needed: input.transport_needed,
    p_special_requests: input.special_requests,
    p_participant_ids: input.participant_ids,
  });

  if (error) {
    throw new Error(error.message);
  }

  return data as string;
}

/**
 * Get a family's registration for a specific picnic with participants
 */
export async function getFamilyRegistration(
  picnicId: string,
  familyId: string,
  userId: string
): Promise<FamilyRegistrationWithParticipants | null> {
  const supabase = await createClient();

  const { data, error } = await supabase.rpc('get_family_registration', {
    p_picnic_id: picnicId,
    p_family_id: familyId,
    p_user_id: userId,
  });

  if (error) {
    throw new Error(error.message);
  }

  if (!data || data.length === 0) {
    return null;
  }

  // Transform flat result into nested structure
  const registrationData = data[0];
  const participants: RegistrationParticipant[] = data
    .filter((row: any) => row.participant_id)
    .map((row: any) => ({
      id: row.participant_id,
      registration_id: row.registration_id,
      family_member_id: row.family_member_id,
      role: row.participant_role,
      attendance_status: row.attendance_status,
      checked_in_at: row.checked_in_at,
      checked_out_at: row.checked_out_at,
      checked_in_by: row.checked_in_by,
      checked_out_by: row.checked_out_by,
      notes: row.notes,
      created_at: row.created_at,
      updated_at: row.updated_at,
      member_user_id: row.member_user_id,
      member_full_name: row.member_full_name,
      member_role: row.member_role,
      family_member_display_order: row.member_display_order,
    }));

  return {
    id: registrationData.registration_id,
    picnic_id: picnicId,
    family_id: familyId,
    registered_by: registrationData.registered_by,
    status: registrationData.status,
    total_adults: registrationData.total_adults,
    total_children: registrationData.total_children,
    dietary_notes: registrationData.dietary_notes,
    transport_needed: registrationData.transport_needed,
    special_requests: registrationData.special_requests,
    confirmed_at: registrationData.confirmed_at,
    cancelled_at: registrationData.cancelled_at,
    cancellation_reason: registrationData.cancellation_reason,
    created_at: registrationData.created_at,
    updated_at: registrationData.updated_at,
    participants,
  };
}

/**
 * Get all registrations for a picnic (admin view)
 */
export async function getPicnicRegistrations(
  picnicId: string,
  userId: string,
  query: ListRegistrationsQuery = { page: 1, limit: 20, sort_by: 'created_at', sort_order: 'desc' }
): Promise<{ registrations: PicnicRegistration[]; total: number }> {
  const supabase = await createClient();

  const { data, error } = await supabase.rpc('get_picnic_registrations', {
    p_picnic_id: picnicId,
    p_user_id: userId,
  });

  if (error) {
    throw new Error(error.message);
  }

  const registrations: PicnicRegistration[] = (data || []).map((row: any) => ({
    id: row.registration_id,
    picnic_id: picnicId,
    family_id: row.family_id,
    family_name: row.family_name,
    registered_by: row.registered_by,
    registered_by_name: row.registered_by_name,
    status: row.status,
    total_adults: row.total_adults,
    total_children: row.total_children,
    dietary_notes: row.dietary_notes,
    transport_needed: row.transport_needed,
    special_requests: row.special_requests,
    confirmed_at: row.confirmed_at,
    cancelled_at: row.cancelled_at,
    cancellation_reason: row.cancellation_reason,
    created_at: row.created_at,
    updated_at: row.updated_at,
    participant_count: row.participant_count,
    checked_in_count: row.checked_in_count,
    checked_out_count: row.checked_out_count,
  }));

  // Apply client-side filtering/sorting/pagination
  let filtered = registrations;

  if (query.status) {
    filtered = filtered.filter((r) => r.status === query.status);
  }

  if (query.search) {
    const searchLower = query.search.toLowerCase();
    filtered = filtered.filter(
      (r) =>
        r.family_name?.toLowerCase().includes(searchLower) ||
        r.registered_by_name?.toLowerCase().includes(searchLower)
    );
  }

  // Sort
  filtered.sort((a, b) => {
    const sortBy = query.sort_by ?? 'created_at';
    const aVal = a[sortBy] ?? '';
    const bVal = b[sortBy] ?? '';
    if (aVal < bVal) return query.sort_order === 'asc' ? -1 : 1;
    if (aVal > bVal) return query.sort_order === 'asc' ? 1 : -1;
    return 0;
  });

  const total = filtered.length;
  const start = (query.page - 1) * query.limit;
  const paginated = filtered.slice(start, start + query.limit);

  return { registrations: paginated, total };
}

/**
 * Get registration statistics for a picnic
 */
export async function getPicnicRegistrationStats(
  picnicId: string,
  userId: string
): Promise<RegistrationStats> {
  const supabase = await createClient();

  const { data, error } = await supabase.rpc('get_picnic_registration_stats', {
    p_picnic_id: picnicId,
    p_user_id: userId,
  });

  if (error) {
    throw new Error(error.message);
  }

  const stats = data?.[0] || {};
  return {
    total_registrations: Number(stats.total_registrations) || 0,
    confirmed_registrations: Number(stats.confirmed_registrations) || 0,
    draft_registrations: Number(stats.draft_registrations) || 0,
    cancelled_registrations: Number(stats.cancelled_registrations) || 0,
    total_participants: Number(stats.total_participants) || 0,
    total_adults: Number(stats.total_adults) || 0,
    total_children: Number(stats.total_children) || 0,
    checked_in_count: Number(stats.checked_in_count) || 0,
    checked_out_count: Number(stats.checked_out_count) || 0,
    not_checked_in_count: Number(stats.not_checked_in_count) || 0,
  };
}

/**
 * Confirm a registration
 */
export async function confirmRegistration(
  input: ConfirmRegistrationInput,
  userId: string
): Promise<void> {
  const supabase = await createClient();

  const { error } = await supabase.rpc('confirm_registration', {
    p_registration_id: input.registration_id,
    p_user_id: userId,
  });

  if (error) {
    throw new Error(error.message);
  }
}

/**
 * Cancel a registration
 */
export async function cancelRegistration(
  input: CancelRegistrationInput,
  userId: string
): Promise<void> {
  const supabase = await createClient();

  const { error } = await supabase.rpc('cancel_registration', {
    p_registration_id: input.registration_id,
    p_user_id: userId,
    p_reason: input.reason,
  });

  if (error) {
    throw new Error(error.message);
  }
}

/**
 * Add a participant to a registration
 */
export async function addRegistrationParticipant(
  input: AddParticipantInput,
  userId: string
): Promise<string> {
  const supabase = await createClient();

  const { data, error } = await supabase.rpc('add_registration_participant', {
    p_registration_id: input.registration_id,
    p_family_member_id: input.family_member_id,
    p_user_id: userId,
  });

  if (error) {
    throw new Error(error.message);
  }

  return data as string;
}

/**
 * Remove a participant from a registration
 */
export async function removeRegistrationParticipant(
  registrationId: string,
  participantId: string,
  userId: string
): Promise<void> {
  const supabase = await createClient();

  const { error } = await supabase.rpc('remove_registration_participant', {
    p_registration_id: registrationId,
    p_participant_id: participantId,
    p_user_id: userId,
  });

  if (error) {
    throw new Error(error.message);
  }
}

/**
 * Check in a participant
 */
export async function checkInParticipant(
  input: CheckInParticipantInput,
  userId: string
): Promise<void> {
  const supabase = await createClient();

  const { error } = await supabase.rpc('check_in_participant', {
    p_registration_id: input.registration_id,
    p_participant_id: input.participant_id,
    p_user_id: userId,
  });

  if (error) {
    throw new Error(error.message);
  }
}

/**
 * Check out a participant
 */
export async function checkOutParticipant(
  input: CheckOutParticipantInput,
  userId: string
): Promise<void> {
  const supabase = await createClient();

  const { error } = await supabase.rpc('check_out_participant', {
    p_registration_id: input.registration_id,
    p_participant_id: input.participant_id,
    p_user_id: userId,
  });

  if (error) {
    throw new Error(error.message);
  }
}

/**
 * Get attendance logs for a registration
 */
export async function getAttendanceLogs(
  registrationId: string,
  userId: string
): Promise<AttendanceLogEntry[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('attendance_logs')
    .select('*')
    .eq('registration_id', registrationId)
    .order('performed_at', { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return (data || []) as AttendanceLogEntry[];
}

/**
 * Get family members available for registration
 */
export async function getFamilyMembersForRegistration(
  familyId: string,
  userId: string
): Promise<
  Array<{
    id: string;
    user_id: string;
    full_name: string;
    role: string;
    display_order: number;
    is_primary: boolean;
  }>
> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('family_members')
    .select('id, user_id, role, display_order, is_primary, profiles!inner(full_name)')
    .eq('family_id', familyId)
    .eq('profiles.is_active', true)
    .order('display_order');

  if (error) {
    throw new Error(error.message);
  }

  return (data || []).map((row: any) => ({
    id: row.id,
    user_id: row.user_id,
    full_name: row.profiles.full_name,
    role: row.role,
    display_order: row.display_order,
    is_primary: row.is_primary,
  }));
}

/**
 * Get all registrations for a picnic across all families the user belongs to
 * Used by member dashboard to show registrations across families
 */
export async function getFamilyRegistrationsForPicnic(
  picnicId: string,
  userId: string
): Promise<FamilyRegistrationWithParticipants[]> {
  const supabase = await createClient();

  // First get all families the user is a member of
  const { data: familyMembers, error: fmError } = await supabase
    .from('family_members')
    .select('family_id')
    .eq('user_id', userId)
    .eq('profiles.is_active', true);

  if (fmError) {
    throw new Error(fmError.message);
  }

  const familyIds = (familyMembers || []).map(fm => fm.family_id);

  if (familyIds.length === 0) {
    return [];
  }

  // Get registrations for each family
  const registrations: FamilyRegistrationWithParticipants[] = [];

  for (const familyId of familyIds) {
    const reg = await getFamilyRegistration(picnicId, familyId, userId);
    if (reg) {
      registrations.push(reg);
    }
  }

  return registrations;
}