import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'
import { signInSchema } from '@/modules/auth/validations'
import { enforceRateLimit } from '@/lib/security/rate-limit'

export async function POST(request: NextRequest) {
  const formData = await request.formData()
  const email = formData.get('email') as string

  const limited = await enforceRateLimit(request, 'auth.signin', email)
  if (limited) return limited

  const supabase = await createClient()

  const rawData = {
    email,
    password: formData.get('password') as string,
  }

  const result = signInSchema.safeParse(rawData)
  if (!result.success) {
    return NextResponse.json(
      { error: result.error.flatten().fieldErrors },
      { status: 400 }
    )
  }

  const { error } = await supabase.auth.signInWithPassword({
    email: result.data.email,
    password: result.data.password,
  })

  if (error) {
    // Do not leak whether the account exists.
    return NextResponse.json(
      { error: { form: ['Invalid email or password'] } },
      { status: 401 }
    )
  }

  return NextResponse.json({ success: true })
}
