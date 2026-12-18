import { createClient } from '@/lib/supabase/server'
import { getCurrentUser, getCurrentUserWithRoles } from '@/lib/permissions'

export async function logAuditEvent({
  action,
  resourceType,
  resourceId,
  oldValues,
  newValues,
  metadata,
}: {
  action: 'CREATE' | 'READ' | 'UPDATE' | 'DELETE' | 'LOGIN' | 'LOGOUT' | 'INVITE' | 'ACCEPT_INVITATION' | 'EXPORT' | 'IMPORT' | 'CHECK_IN' | 'CHECK_OUT'
  resourceType: string
  resourceId: string
  oldValues?: Record<string, unknown>
  newValues?: Record<string, unknown>
  metadata?: Record<string, unknown>
}) {
  const supabase = await createClient()
  const { user } = await getCurrentUser()

  if (!user) {
    return { error: 'No user found' }
  }

  const { error } = await supabase.rpc('log_audit_event', {
    p_user_id: user.id,
    p_action: action,
    p_resource_type: resourceType,
    p_resource_id: resourceId,
    p_old_values: oldValues || null,
    p_new_values: newValues || null,
    p_metadata: metadata || null,
  })

  if (error) {
    console.error('Failed to log audit event:', error)
    return { error: 'Failed to log audit event' }
  }

  return { success: true }
}

export async function getAuditLog({
  resourceType,
  resourceId,
  userId,
  action,
  startDate,
  endDate,
  limit = 50,
  offset = 0,
}: {
  resourceType?: string
  resourceId?: string
  userId?: string
  action?: string
  startDate?: string
  endDate?: string
  limit?: number
  offset?: number
}) {
  const supabase = await createClient()
  const { user, roles } = await getCurrentUserWithRoles()

  if (!user) {
    return { error: { form: ['You must be signed in'] } }
  }

  const isSuperAdmin = roles.includes('SUPER_ADMIN')

  let query = supabase
    .from('audit_logs')
    .select(`
      *,
      profiles:user_id (
        id,
        email,
        full_name
      )
    `)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1)

  if (resourceType) {
    query = query.eq('resource_type', resourceType)
  }

  if (resourceId) {
    query = query.eq('resource_id', resourceId)
  }

  if (userId) {
    query = query.eq('user_id', userId)
  }

  if (action) {
    query = query.eq('action', action)
  }

  if (startDate) {
    query = query.gte('created_at', startDate)
  }

  if (endDate) {
    query = query.lte('created_at', endDate)
  }

  // Non-super-admins can only see their own audit logs
  if (!isSuperAdmin) {
    query = query.eq('user_id', user.id)
  }

  const { data: logs, error, count } = await query

  if (error) {
    return { error: { form: ['Failed to load audit logs'] } }
  }

  return { logs, total: count }
}