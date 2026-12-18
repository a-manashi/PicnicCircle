'use server';

import { revalidatePath } from 'next/cache';
import { getCurrentUserWithRoles } from '@/lib/permissions';
import { logAuditEvent } from '@/lib/audit';
import { createClient } from '@/lib/supabase/server';
import {
  createRegistrationSchema,
  updateRegistrationSchema,
  addParticipantSchema,
  checkInParticipantSchema,
  checkOutParticipantSchema,
  cancelRegistrationSchema,
  confirmRegistrationSchema,
  getRegistrationsFilterSchema,
  listRegistrationsQuerySchema,
  type CreateRegistrationInput,
  type UpdateRegistrationInput,
  type AddParticipantInput,
  type CheckInParticipantInput,
  type CheckOutParticipantInput,
  type CancelRegistrationInput,
  type ConfirmRegistrationInput,
  type ListRegistrationsQuery,
} from './validations';
import {
  createFamilyRegistration,
  getFamilyRegistration,
  getPicnicRegistrations,
  getPicnicRegistrationStats,
  confirmRegistration,
  cancelRegistration,
  addRegistrationParticipant,
  removeRegistrationParticipant,
  checkInParticipant,
  checkOutParticipant,
  getAttendanceLogs,
  getFamilyMembersForRegistration,
  getFamilyRegistrationsForPicnic,
} from './queries';
import { checkSharedRateLimit, type RateLimitAction } from '@/lib/security/rate-limit';

/**
 * Create a new family registration for a picnic
 */
export async function createRegistrationAction(input: CreateRegistrationInput) {
  // Rate limiting
  await checkSharedRateLimit('registrations.create', 'server', 'create');

  const { user, profile, roles, familyMemberships } = await getCurrentUserWithRoles();

  if (!user) {
    throw new Error('User not authenticated');
  }

  // Validate input
  const validated = createRegistrationSchema.parse(input);

  // Check if user is head/spouse of the family
  const familyMembership = familyMemberships.find(
    (fm) => fm.family_id === validated.family_id && ['HEAD', 'SPOUSE'].includes(fm.role)
  );

  if (!familyMembership) {
    throw new Error('Only family heads or spouses can create registrations');
  }

  // Create registration
  const registrationId = await createFamilyRegistration(validated, user.id);

  // Revalidate paths
  revalidatePath(`/picnics/${validated.picnic_id}`);
  revalidatePath(`/dashboard/registrations`);

  // Audit log
  await logAuditEvent({
    action: 'CREATE',
    resourceType: 'picnic_registrations',
    resourceId: registrationId,
    newValues: {
      picnic_id: validated.picnic_id,
      family_id: validated.family_id,
      total_adults: validated.total_adults,
      total_children: validated.total_children,
      participant_count: validated.participant_ids.length,
    },
  });

  return { registrationId };
}

/**
 * Get current user's family registration for a picnic
 */
export async function getMyRegistrationAction(picnicId: string) {
  const { user, profile, roles, familyMemberships } = await getCurrentUserWithRoles();

  if (!user) {
    return null;
  }

  // User must have a family
  if (familyMemberships.length === 0) {
    return null;
  }

  const familyId = familyMemberships[0].family_id;

  return getFamilyRegistration(picnicId, familyId, user.id);
}

/**
 * Get all registrations for a picnic (admin view)
 */
export async function getRegistrationsAction(
  picnicId: string,
  query: Partial<ListRegistrationsQuery> = {}
) {
  // Rate limiting
  await checkSharedRateLimit('registrations.list', 'server', 'list');

  const { user, roles } = await getCurrentUserWithRoles();

  if (!user) {
    throw new Error('User not authenticated');
  }

  // Validate query - schema has defaults for all fields
  const validatedQuery = listRegistrationsQuerySchema.parse(query);

  const { registrations, total } = await getPicnicRegistrations(picnicId, user.id, validatedQuery);

  return { registrations, total, page: validatedQuery.page, limit: validatedQuery.limit };
}

/**
 * Get registration statistics for a picnic
 */
export async function getRegistrationStatsAction(picnicId: string) {
  const { user, roles } = await getCurrentUserWithRoles();

  if (!user) {
    throw new Error('User not authenticated');
  }

  return getPicnicRegistrationStats(picnicId, user.id);
}

/**
 * Update a registration (draft only)
 */
export async function updateRegistrationAction(
  registrationId: string,
  input: UpdateRegistrationInput
) {
  await checkSharedRateLimit('registrations.update', 'server', 'update');

  const { user, familyMemberships, roles } = await getCurrentUserWithRoles();

  if (!user) {
    throw new Error('User not authenticated');
  }

  const validated = updateRegistrationSchema.parse(input);

  const supabase = await createClient();

  // Get registration to check permissions
  const { data: reg, error: regError } = await supabase
    .from('picnic_registrations')
    .select('family_id, status, picnic_id')
    .eq('id', registrationId)
    .single();

  if (regError || !reg) {
    throw new Error('Registration not found');
  }

  // Check permission
  const isFamilyHead = familyMemberships.some(
    (fm) => fm.family_id === reg.family_id && ['HEAD', 'SPOUSE'].includes(fm.role)
  );
  const isAdmin = roles.includes('SUPER_ADMIN') || roles.includes('PICNIC_ADMIN');

  if (!isFamilyHead && !isAdmin) {
    throw new Error('Not authorized to update this registration');
  }

  if (reg.status !== 'DRAFT') {
    throw new Error('Can only update draft registrations');
  }

  // Update
  const { error } = await supabase
    .from('picnic_registrations')
    .update(validated)
    .eq('id', registrationId);

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath(`/picnics/${reg.picnic_id}`);
  revalidatePath(`/dashboard/registrations`);

  await logAuditEvent({
    action: 'UPDATE',
    resourceType: 'picnic_registrations',
    resourceId: registrationId,
    newValues: validated,
  });

  return { success: true };
}

/**
 * Confirm a registration
 */
export async function confirmRegistrationAction(input: ConfirmRegistrationInput) {
  await checkSharedRateLimit('registrations.confirm', 'server', 'confirm');

  const { user, familyMemberships, roles } = await getCurrentUserWithRoles();

  if (!user) {
    throw new Error('User not authenticated');
  }

  const validated = confirmRegistrationSchema.parse(input);

  await confirmRegistration(validated, user.id);

  // Revalidate
  const supabase = await createClient();
  const { data: reg } = await supabase
    .from('picnic_registrations')
    .select('picnic_id')
    .eq('id', validated.registration_id)
    .single();

  if (reg) {
    revalidatePath(`/picnics/${reg.picnic_id}`);
    revalidatePath(`/dashboard/registrations`);
  }

  await logAuditEvent({
    action: 'UPDATE',
    resourceType: 'picnic_registrations',
    resourceId: validated.registration_id,
    newValues: { status: 'CONFIRMED' },
  });

  return { success: true };
}

/**
 * Cancel a registration
 */
export async function cancelRegistrationAction(input: CancelRegistrationInput) {
  await checkSharedRateLimit('registrations.cancel', 'server', 'cancel');

  const { user, familyMemberships, roles } = await getCurrentUserWithRoles();

  if (!user) {
    throw new Error('User not authenticated');
  }

  const validated = cancelRegistrationSchema.parse(input);

  await cancelRegistration(validated, user.id);

  // Revalidate
  const supabase = await createClient();
  const { data: reg } = await supabase
    .from('picnic_registrations')
    .select('picnic_id')
    .eq('id', validated.registration_id)
    .single();

  if (reg) {
    revalidatePath(`/picnics/${reg.picnic_id}`);
    revalidatePath(`/dashboard/registrations`);
  }

  await logAuditEvent({
    action: 'UPDATE',
    resourceType: 'picnic_registrations',
    resourceId: validated.registration_id,
    newValues: { status: 'CANCELLED', reason: validated.reason },
  });

  return { success: true };
}

/**
 * Add a participant to a registration
 */
export async function addParticipantAction(input: AddParticipantInput) {
  await checkSharedRateLimit('registrations.add_participant', 'server', 'add_participant');

  const { user, familyMemberships, roles } = await getCurrentUserWithRoles();

  if (!user) {
    throw new Error('User not authenticated');
  }

  const validated = addParticipantSchema.parse(input);

  const participantId = await addRegistrationParticipant(validated, user.id);

  // Revalidate
  const supabase = await createClient();
  const { data: reg } = await supabase
    .from('picnic_registrations')
    .select('picnic_id')
    .eq('id', validated.registration_id)
    .single();

  if (reg) {
    revalidatePath(`/picnics/${reg.picnic_id}`);
    revalidatePath(`/dashboard/registrations`);
  }

  await logAuditEvent({
    action: 'CREATE',
    resourceType: 'registration_participants',
    resourceId: participantId,
    newValues: {
      registration_id: validated.registration_id,
      family_member_id: validated.family_member_id,
    },
  });

  return { participantId };
}

/**
 * Remove a participant from a registration
 */
export async function removeParticipantAction(registrationId: string, participantId: string) {
  await checkSharedRateLimit('registrations.remove_participant', 'server', 'remove_participant');

  const { user, familyMemberships, roles } = await getCurrentUserWithRoles();

  if (!user) {
    throw new Error('User not authenticated');
  }

  await removeRegistrationParticipant(registrationId, participantId, user.id);

  // Revalidate
  const supabase = await createClient();
  const { data: reg } = await supabase
    .from('picnic_registrations')
    .select('picnic_id')
    .eq('id', registrationId)
    .single();

  if (reg) {
    revalidatePath(`/picnics/${reg.picnic_id}`);
    revalidatePath(`/dashboard/registrations`);
  }

  await logAuditEvent({
    action: 'DELETE',
    resourceType: 'registration_participants',
    resourceId: participantId,
    oldValues: { registration_id: registrationId },
  });

  return { success: true };
}

/**
 * Check in a participant
 */
export async function checkInParticipantAction(input: CheckInParticipantInput) {
  await checkSharedRateLimit('attendance.check_in', 'server', 'check_in');

  const { user, roles } = await getCurrentUserWithRoles();

  if (!user) {
    throw new Error('User not authenticated');
  }

  const validated = checkInParticipantSchema.parse(input);

  await checkInParticipant(validated, user.id);

  // Revalidate
  const supabase = await createClient();
  const { data: reg } = await supabase
    .from('picnic_registrations')
    .select('picnic_id')
    .eq('id', validated.registration_id)
    .single();

  if (reg) {
    revalidatePath(`/picnics/${reg.picnic_id}`);
    revalidatePath(`/admin/picnics/${reg.picnic_id}/attendance`);
  }

  await logAuditEvent({
    action: 'UPDATE',
    resourceType: 'registration_participants',
    resourceId: validated.participant_id,
    newValues: { attendance_status: 'CHECKED_IN' },
  });

  return { success: true };
}

/**
 * Check out a participant
 */
export async function checkOutParticipantAction(input: CheckOutParticipantInput) {
  await checkSharedRateLimit('attendance.check_out', 'server', 'check_out');

  const { user, roles } = await getCurrentUserWithRoles();

  if (!user) {
    throw new Error('User not authenticated');
  }

  const validated = checkOutParticipantSchema.parse(input);

  await checkOutParticipant(validated, user.id);

  // Revalidate
  const supabase = await createClient();
  const { data: reg } = await supabase
    .from('picnic_registrations')
    .select('picnic_id')
    .eq('id', validated.registration_id)
    .single();

  if (reg) {
    revalidatePath(`/picnics/${reg.picnic_id}`);
    revalidatePath(`/admin/picnics/${reg.picnic_id}/attendance`);
  }

  await logAuditEvent({
    action: 'UPDATE',
    resourceType: 'registration_participants',
    resourceId: validated.participant_id,
    newValues: { attendance_status: 'CHECKED_OUT' },
  });

  return { success: true };
}

/**
 * Get attendance logs for a registration
 */
export async function getAttendanceLogsAction(registrationId: string) {
  const { user } = await getCurrentUserWithRoles();

  if (!user) {
    throw new Error('User not authenticated');
  }

  return getAttendanceLogs(registrationId, user.id);
}

/**
 * Get family members available for registration
 */
export async function getFamilyMembersForRegistrationAction(familyId: string) {
  const { user, familyMemberships } = await getCurrentUserWithRoles();

  if (!user) {
    throw new Error('User not authenticated');
  }

  // Check permission
  const isFamilyHead = familyMemberships.some(
    (fm) => fm.family_id === familyId && ['HEAD', 'SPOUSE'].includes(fm.role)
  );
  const isAdmin = familyMemberships.some(
    (fm) => fm.role === 'FAMILY_ADMIN'
  );

  if (!isFamilyHead && !isAdmin) {
    throw new Error('Not authorized to view family members');
  }

  return getFamilyMembersForRegistration(familyId, user.id);
}

/**
 * Get all registrations for a picnic across all families the user belongs to
 * Used by member dashboard to show registrations across families
 */
export async function getFamilyRegistrationsForPicnicAction(picnicId: string) {
  const { user } = await getCurrentUserWithRoles();

  if (!user) {
    throw new Error('User not authenticated');
  }

  return getFamilyRegistrationsForPicnic(picnicId, user.id);
}