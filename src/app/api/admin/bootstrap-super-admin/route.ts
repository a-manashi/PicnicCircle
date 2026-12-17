import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { enforceRateLimit } from '@/lib/security/rate-limit'
import {
  BOOTSTRAP_SECRET_ENV,
  canBootstrapSuperAdmin,
  isBootstrapSecretConfigured,
  verifyBootstrapSecret,
} from '@/lib/security/bootstrap'

/**
 * One-time SUPER_ADMIN bootstrap.
 *
 * Requirements:
 * - Authenticated session (caller becomes SUPER_ADMIN)
 * - Header `x-bootstrap-secret` matching BOOTSTRAP_SUPER_ADMIN_SECRET (>= 32 chars)
 * - No existing SUPER_ADMIN and bootstrap lock unused
 *
 * This is not a public registration path.
 */
export async function POST(request: NextRequest) {
  const limited = await enforceRateLimit(request, 'admin.bootstrap')
  if (limited) return limited

  if (!isBootstrapSecretConfigured()) {
    return NextResponse.json(
      { error: { form: ['Bootstrap is not configured'] } },
      { status: 503 }
    )
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const secret = request.headers.get('x-bootstrap-secret')
  const secretValid = verifyBootstrapSecret(secret)

  const admin = createAdminClient()

  const { count: superAdminCount, error: countError } = await admin
    .from('user_roles')
    .select('*', { count: 'exact', head: true })
    .eq('role', 'SUPER_ADMIN')

  if (countError) {
    return NextResponse.json(
      { error: { form: ['Unable to verify bootstrap state'] } },
      { status: 500 }
    )
  }

  const { data: bootstrapState, error: stateError } = await admin
    .from('app_bootstrap_state')
    .select('super_admin_bootstrapped_at, super_admin_user_id')
    .eq('id', true)
    .maybeSingle()

  if (stateError) {
    return NextResponse.json(
      { error: { form: ['Unable to verify bootstrap state'] } },
      { status: 500 }
    )
  }

  const decision = canBootstrapSuperAdmin({
    isAuthenticated: Boolean(user),
    secretValid,
    existingSuperAdminCount: superAdminCount ?? 0,
    alreadyBootstrapped: Boolean(bootstrapState?.super_admin_bootstrapped_at),
  })

  if (!decision.ok) {
    return NextResponse.json(
      { error: { form: [decision.reason] } },
      { status: decision.reason === 'Authentication required' ? 401 : 403 }
    )
  }

  if (!user) {
    return NextResponse.json(
      { error: { form: ['Authentication required'] } },
      { status: 401 }
    )
  }

  const { error: roleError } = await admin.from('user_roles').insert({
    user_id: user.id,
    role: 'SUPER_ADMIN',
    assigned_by: user.id,
  })

  if (roleError) {
    return NextResponse.json(
      { error: { form: ['Failed to assign SUPER_ADMIN role'] } },
      { status: 500 }
    )
  }

  const bootstrappedAt = new Date().toISOString()
  const { error: lockError } = await admin
    .from('app_bootstrap_state')
    .update({
      super_admin_bootstrapped_at: bootstrappedAt,
      super_admin_user_id: user.id,
    })
    .eq('id', true)
    .is('super_admin_bootstrapped_at', null)

  if (lockError) {
    // Best-effort rollback of role if lock fails (race).
    await admin
      .from('user_roles')
      .delete()
      .eq('user_id', user.id)
      .eq('role', 'SUPER_ADMIN')

    return NextResponse.json(
      { error: { form: ['Bootstrap already completed'] } },
      { status: 403 }
    )
  }

  await admin.rpc('log_audit_event', {
    p_user_id: user.id,
    p_action: 'UPDATE',
    p_resource_type: 'user_role',
    p_resource_id: user.id,
    p_old_values: null,
    p_new_values: { role: 'SUPER_ADMIN', via: 'bootstrap' },
    p_ip_address: null,
    p_user_agent: request.headers.get('user-agent'),
  })

  return NextResponse.json({
    success: true,
    bootstrappedAt,
    note: `Rotate/remove ${BOOTSTRAP_SECRET_ENV} after successful bootstrap.`,
  })
}
