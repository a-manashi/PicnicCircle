import type { RegistrationStatus, AttendanceStatus, ParticipantRole, FamilyMember, Profile } from '@/lib/supabase/types';

export interface RegistrationParticipant {
  id: string;
  registration_id: string;
  family_member_id: string;
  role: ParticipantRole;
  attendance_status: AttendanceStatus;
  checked_in_at: string | null;
  checked_out_at: string | null;
  checked_in_by: string | null;
  checked_out_by: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  // Joined fields
  member_user_id?: string;
  member_full_name?: string;
  member_role?: string;
  family_member_display_order?: number;
}

export interface PicnicRegistration {
  id: string;
  picnic_id: string;
  family_id: string;
  registered_by: string;
  status: RegistrationStatus;
  total_adults: number;
  total_children: number;
  dietary_notes: string | null;
  transport_needed: boolean;
  special_requests: string | null;
  confirmed_at: string | null;
  cancelled_at: string | null;
  cancellation_reason: string | null;
  created_at: string;
  updated_at: string;
  // Joined fields
  family_name?: string;
  registered_by_name?: string;
  participant_count?: number;
  checked_in_count?: number;
  checked_out_count?: number;
}

export interface FamilyRegistrationWithParticipants extends PicnicRegistration {
  participants: RegistrationParticipant[];
}

export interface FamilyMemberWithProfile extends FamilyMember {
  profile: Profile;
}

export interface RegistrationStats {
  total_registrations: number;
  confirmed_registrations: number;
  draft_registrations: number;
  cancelled_registrations: number;
  total_participants: number;
  total_adults: number;
  total_children: number;
  checked_in_count: number;
  checked_out_count: number;
  not_checked_in_count: number;
}

export interface CreateRegistrationInput {
  picnic_id: string;
  family_id: string;
  total_adults: number;
  total_children: number;
  dietary_notes?: string;
  transport_needed?: boolean;
  special_requests?: string;
  participant_ids: string[];
}

export interface UpdateRegistrationInput {
  total_adults?: number;
  total_children?: number;
  dietary_notes?: string;
  transport_needed?: boolean;
  special_requests?: string;
}

export interface AddParticipantInput {
  registration_id: string;
  family_member_id: string;
}

export interface CheckInParticipantInput {
  registration_id: string;
  participant_id: string;
}

export interface CheckOutParticipantInput {
  registration_id: string;
  participant_id: string;
}

export interface CancelRegistrationInput {
  registration_id: string;
  reason: string;
}

export interface ConfirmRegistrationInput {
  registration_id: string;
}

export interface GetRegistrationsFilter {
  picnic_id: string;
  status?: RegistrationStatus;
  family_id?: string;
}

export interface AttendanceLogEntry {
  id: string;
  registration_id: string;
  participant_id: string;
  action: 'CHECK_IN' | 'CHECK_OUT';
  performed_by: string;
  performed_at: string;
  notes: string | null;
}