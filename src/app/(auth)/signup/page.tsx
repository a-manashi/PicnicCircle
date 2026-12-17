import { Suspense } from 'react'
import SignUpContent from './SignUpContent'

async function SignUpPageContent({ searchParams }: { searchParams: Promise<{ redirect?: string; token?: string }> }) {
  const { redirect = '/dashboard', token } = await searchParams
  return <SignUpContent redirect={redirect} token={token} />
}

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string; token?: string }>
}) {
  return (
    <Suspense fallback={<SignUpSkeleton />}>
      <SignUpPageContent searchParams={searchParams} />
    </Suspense>
  )
}

function SignUpSkeleton() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/30 px-4 py-12">
      <div className="w-full max-w-md">
        <div className="animate-pulse space-y-4">
          <div className="h-6 w-1/2 mx-auto rounded bg-muted" />
          <div className="h-4 w-1/3 mx-auto rounded bg-muted" />
          <div className="h-48 w-full rounded bg-muted mt-8" />
          <div className="h-10 w-full rounded bg-muted mt-4" />
        </div>
      </div>
    </div>
  )
}