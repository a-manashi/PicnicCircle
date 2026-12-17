import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'
import { resetPasswordSchema } from '@/modules/auth/validations'
import { enforceRateLimit } from '@/lib/security/rate-limit'

export async function POST(request: NextRequest) {
  const limited = await enforceRateLimit(request, 'auth.reset-password')
  if (limited) return limited

  const supabase = await createClient()
  const formData = await request.formData()

  const rawData = {
    password: formData.get('password') as string,
    confirmPassword: formData.get('confirmPassword') as string,
  }

  const result = resetPasswordSchema.safeParse(rawData)
  if (!result.success) {
    return NextResponse.json(
      { error: result.error.flatten().fieldErrors },
      { status: 400 }
    )
  }

  const { error } = await supabase.auth.updateUser({ password: result.data.password })

  if (error) {
    return NextResponse.json(
      { error: { form: ['Unable to update password'] } },
      { status: 400 }
    )
  }

  return NextResponse.json({ success: true })
}
