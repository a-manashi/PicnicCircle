import { Suspense } from 'react'
import SignInContent from './SignInContent'

async function SignInPageContent({ searchParams }: { searchParams: Promise<{ redirect?: string }> }) {
  const { redirect = '/dashboard' } = await searchParams
  return <SignInContent redirect={redirect} />
}

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string }>
}) {
  return (
    <Suspense fallback={<SignInSkeleton />}>
      <SignInPageContent searchParams={searchParams} />
    </Suspense>
  )
}

function SignInSkeleton() {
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