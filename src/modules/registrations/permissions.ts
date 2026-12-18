import { getCurrentUserWithRoles } from '@/lib/permissions';
import { createClient } from '@/lib/supabase/server';

export interface RegistrationPermissions {
  canCreate: boolean;
  canUpdate: boolean;
  canConfirm: boolean;
  canCancel: boolean;
  canDelete: boolean;
  canManageParticipants: boolean;
  canCheckIn: boolean;
  canCheckOut: boolean;
  canViewAll: boolean;
  canViewStats: boolean;
}

interface FamilyMembership {
  id: string;
  family_id: string;
  role: string;
  display_order: number;
  is_primary: boolean;
}

/**
 * Get family memberships for the current user
 */
async function getUserFamilyMemberships(userId: string, supabase: Awaited<ReturnType<typeof createClient>>): Promise<FamilyMembership[]> {
  const { data } = await supabase
    .from('family_members')
    .select('id, family_id, role, display_order, is_primary')
    .eq('user_id', userId);
  return data || [];
}

/**
 * Get permissions for a specific registration
 */
export async function getRegistrationPermissions(
  registrationId: string
): Promise<RegistrationPermissions> {
  const { user, roles } = await getCurrentUserWithRoles();
  const supabase = await createClient();

  if (!user) {
    return {
      canCreate: false,
      canUpdate: false,
      canConfirm: false,
      canCancel: false,
      canDelete: false,
      canManageParticipants: false,
      canCheckIn: false,
      canCheckOut: false,
      canViewAll: false,
      canViewStats: false,
    };
  }

  const familyMemberships = await getUserFamilyMemberships(user.id, supabase);

  // Get registration details
  const { data: registration, error } = await supabase
    .from('picnic_registrations')
    .select('family_id, status, picnic_id')
    .eq('id', registrationId)
    .single();

  if (error || !registration) {
    return {
      canCreate: false,
      canUpdate: false,
      canConfirm: false,
      canCancel: false,
      canDelete: false,
      canManageParticipants: false,
      canCheckIn: false,
      canCheckOut: false,
      canViewAll: false,
      canViewStats: false,
    };
  }

  // Get picnic to check organizer
  const { data: picnic } = await supabase
    .from('picnics')
    .select('created_by, family_id as picnic_family_id')
    .eq('id', registration.picnic_id)
    .single();

  const isSuperAdmin = roles.includes('SUPER_ADMIN');
  const isPicnicAdmin = roles.includes('PICNIC_ADMIN');
  const isOrganizer = (picnic as any)?.created_by === user.id;
  const isFamilyHead = familyMemberships.some(
    (fm) => fm.family_id === registration.family_id && ['HEAD', 'SPOUSE'].includes(fm.role)
  );
  const isFamilyMember = familyMemberships.some(
    (fm) => fm.family_id === registration.family_id
  );

  const isDraft = registration.status === 'DRAFT';
  const isConfirmed = registration.status === 'CONFIRMED';
  const isCancelled = registration.status === 'CANCELLED';

  return {
    // Can create new registration for this picnic/family
    canCreate: isSuperAdmin || isPicnicAdmin || isFamilyHead,

    // Can update registration details (draft only)
    canUpdate: (isSuperAdmin || isPicnicAdmin || isFamilyHead) && isDraft,

    // Can confirm registration (draft -> confirmed)
    canConfirm: (isSuperAdmin || isPicnicAdmin || isFamilyHead) && isDraft,

    // Can cancel registration
    canCancel: (isSuperAdmin || isPicnicAdmin || isFamilyHead) && !isCancelled,

    // Can delete registration (super admin only)
    canDelete: isSuperAdmin,

    // Can add/remove participants (draft only)
    canManageParticipants: (isSuperAdmin || isPicnicAdmin || isFamilyHead) && isDraft,

    // Can check in participants (confirmed registrations, organizers/admins)
    canCheckIn: (isSuperAdmin || isPicnicAdmin || isOrganizer) && isConfirmed,

    // Can check out participants
    canCheckOut: (isSuperAdmin || isPicnicAdmin || isOrganizer) && isConfirmed,

    // Can view all registrations for a picnic
    canViewAll: isSuperAdmin || isPicnicAdmin || isOrganizer,

    // Can view stats
    canViewStats: isSuperAdmin || isPicnicAdmin || isOrganizer || isFamilyMember,
  };
}

/**
 * Get permissions for a picnic's registrations (admin view)
 */
export async function getPicnicRegistrationPermissions(
  picnicId: string
): Promise<Pick<RegistrationPermissions, 'canViewAll' | 'canViewStats' | 'canCreate'>> {
  const { user, roles } = await getCurrentUserWithRoles();
  const supabase = await createClient();

  if (!user) {
    return {
      canViewAll: false,
      canViewStats: false,
      canCreate: false,
    };
  }

  const { data: picnic } = await supabase
    .from('picnics')
    .select('created_by, family_id')
    .eq('id', picnicId)
    .single();

  const isSuperAdmin = roles.includes('SUPER_ADMIN');
  const isPicnicAdmin = roles.includes('PICNIC_ADMIN');
  const isOrganizer = picnic?.created_by === user.id;

  return {
    canViewAll: isSuperAdmin || isPicnicAdmin || isOrganizer,
    canViewStats: isSuperAdmin || isPicnicAdmin || isOrganizer,
    canCreate: isSuperAdmin || isPicnicAdmin,
  };
}

/**
 * Check if user can manage a specific family's registration for a picnic
 *
 * Note: This function now checks that the registration is in DRAFT status,
 * consistent with getRegistrationPermissions().canManageParticipants.
 *
 * @param picnicId - The picnic ID
 * @param familyId - The family ID
 * @param registrationId - The registration ID (required to check DRAFT status)
 */
export async function canManageFamilyRegistration(
  picnicId: string,
  familyId: string,
  registrationId: string
): Promise<boolean> {
  const { user, roles } = await getCurrentUserWithRoles();
  const supabase = await createClient();

  if (!user) return false;

  const familyMemberships = await getUserFamilyMemberships(user.id, supabase);

  const isSuperAdmin = roles.includes('SUPER_ADMIN');
  const isPicnicAdmin = roles.includes('PICNIC_ADMIN');
  const isFamilyHead = familyMemberships.some(
    (fm: FamilyMembership) => fm.family_id === familyId && ['HEAD', 'SPOUSE'].includes(fm.role)
  );

  // Check registration status - only family heads/admins can manage in DRAFT status
  const { data: registration } = await supabase
    .from('picnic_registrations')
    .select('status')
    .eq('id', registrationId)
    .single();

  const isDraft = registration?.status === 'DRAFT';

  return (isSuperAdmin || isPicnicAdmin || isFamilyHead) && isDraft;
}

/**
 * Check if user can view a family's registration
 */
export async function canViewFamilyRegistration(
  picnicId: string,
  familyId: string
): Promise<boolean> {
  const { user, roles } = await getCurrentUserWithRoles();
  const supabase = await createClient();

  if (!user) return false;

  const familyMemberships = await getUserFamilyMemberships(user.id, supabase);

  const isSuperAdmin = roles.includes('SUPER_ADMIN');
  const isPicnicAdmin = roles.includes('PICNIC_ADMIN');
  const isFamilyMember = familyMemberships.some(
    (fm: FamilyMembership) => fm.family_id === familyId
  );

  // Also check if user is picnic organizer
  const { data: picnic } = await supabase
    .from('picnics')
    .select('created_by')
    .eq('id', picnicId)
    .single();

  const isOrganizer = (picnic as any)?.created_by === user.id;

  return isSuperAdmin || isPicnicAdmin || isOrganizer || isFamilyMember;
}

/**
 * Check if user can create a registration for a family/picnic
 */
export async function canCreateRegistration(
  userId: string,
  familyId: string,
  picnicId: string
): Promise<{ allowed: boolean; reason?: string; memberId?: string }> {
  const { user, roles } = await getCurrentUserWithRoles();
  const supabase = await createClient();

  if (!user) {
    return { allowed: false, reason: 'User not authenticated' };
  }

  // Verify the user matches
  if (user.id !== userId) {
    return { allowed: false, reason: 'User mismatch' };
  }

  const familyMemberships = await getUserFamilyMemberships(user.id, supabase);

  const isSuperAdmin = roles.includes('SUPER_ADMIN');
  const isPicnicAdmin = roles.includes('PICNIC_ADMIN');
  const isFamilyHead = familyMemberships.some(
    (fm: FamilyMembership) => fm.family_id === familyId && ['HEAD', 'SPOUSE'].includes(fm.role)
  );

  if (!isSuperAdmin && !isPicnicAdmin && !isFamilyHead) {
    return { allowed: false, reason: 'Only family heads, spouses, or admins can create registrations' };
  }

  // Get the family member ID for the registered_by field
  const familyMember = familyMemberships.find(
    (fm: FamilyMembership) => fm.family_id === familyId && ['HEAD', 'SPOUSE'].includes(fm.role)
  );

  return { allowed: true, memberId: familyMember?.id };
}

/**
 * Check if user can manage a registration
 * Aligned with canManageFamilyRegistration - now takes picnicId to properly check PICNIC_ADMIN permissions
 */
export async function canManageRegistration(
  userId: string,
  familyId: string,
  picnicId: string
): Promise<{ allowed: boolean; reason?: string; memberId?: string }> {
  const { user, roles } = await getCurrentUserWithRoles();
  const supabase = await createClient();

  if (!user) {
    return { allowed: false, reason: 'User not authenticated' };
  }

  if (user.id !== userId) {
    return { allowed: false, reason: 'User mismatch' };
  }

  const familyMemberships = await getUserFamilyMemberships(user.id, supabase);

  const isSuperAdmin = roles.includes('SUPER_ADMIN');
  const isPicnicAdmin = roles.includes('PICNIC_ADMIN');
  const isFamilyHead = familyMemberships.some(
    (fm: FamilyMembership) => fm.family_id === familyId && ['HEAD', 'SPOUSE'].includes(fm.role)
  );

  if (!isSuperAdmin && !isPicnicAdmin && !isFamilyHead) {
    return { allowed: false, reason: 'Not authorized to manage this registration' };
  }

  // Get the family member ID
  const familyMember = familyMemberships.find(
    (fm: FamilyMembership) => fm.family_id === familyId && ['HEAD', 'SPOUSE'].includes(fm.role)
  );

  return { allowed: true, memberId: familyMember?.id };
}

/**
 * Check if user can manage attendance for a registration
 */
export async function canManageAttendance(
  userId: string,
  familyId: string,
  picnicId: string
): Promise<{ allowed: boolean; reason?: string; memberId?: string }> {
  const { user, roles } = await getCurrentUserWithRoles();
  const supabase = await createClient();

  if (!user) {
    return { allowed: false, reason: 'User not authenticated' };
  }

  if (user.id !== userId) {
    return { allowed: false, reason: 'User mismatch' };
  }

  const familyMemberships = await getUserFamilyMemberships(user.id, supabase);

  const isSuperAdmin = roles.includes('SUPER_ADMIN');
  const isPicnicAdmin = roles.includes('PICNIC_ADMIN');

  // Get picnic to check organizer
  const { data: picnic } = await supabase
    .from('picnics')
    .select('created_by')
    .eq('id', picnicId)
    .single();

  const isOrganizer = (picnic as any)?.created_by === user.id;

  if (!isSuperAdmin && !isPicnicAdmin && !isOrganizer) {
    return { allowed: false, reason: 'Only picnic organizers and admins can manage attendance' };
  }

  // Get the family member ID for the checked_in_by field
  const familyMember = familyMemberships.find(
    (fm: FamilyMembership) => fm.family_id === familyId
  );

  return { allowed: true, memberId: familyMember?.id };
}