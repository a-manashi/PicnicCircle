import { Suspense } from 'react'
import AcceptInvitationContent from './AcceptInvitationContent'

async function AcceptInvitationPageContent({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>
}) {
  return <AcceptInvitationContent searchParams={searchParams} />
}

export default async function AcceptInvitationPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>
}) {
  return (
    <Suspense fallback={<AcceptInvitationSkeleton />}>
      <AcceptInvitationPageContent searchParams={searchParams} />
    </Suspense>
  )
}

function AcceptInvitationSkeleton() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/30 px-4 py-12">
      <div className="w-full max-w-md">
        <div className="animate-pulse space-y-4">
          <div className="h-12 w-12 mx-auto rounded-full bg-muted" />
          <div className="h-6 w-3/4 mx-auto rounded bg-muted" />
          <div className="h-4 w-1/2 mx-auto rounded bg-muted" />
          <div className="h-40 w-full rounded bg-muted mt-8" />
          <div className="h-10 w-full rounded bg-muted mt-4" />
        </div>
      </div>
    </div>
  )
}