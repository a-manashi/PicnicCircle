'use client'

import { Suspense } from 'react'
import { usePathname } from 'next/navigation'
import { DashboardSidebar } from './DashboardSidebar'
import { DashboardNav } from './DashboardNav'
import { Skeleton } from '@/components/ui/skeleton'

function DashboardSidebarWithPathname() {
  const pathname = usePathname()
  return <DashboardSidebar pathname={pathname} />
}

function DashboardNavWithPathname() {
  const pathname = usePathname()
  return <DashboardNav pathname={pathname} />
}

function DashboardSidebarSkeleton() {
  return (
    <aside className="fixed left-0 top-0 z-50 h-screen border-r bg-background w-64">
      <div className="flex h-full flex-col">
        <div className="flex h-16 items-center justify-between border-b px-4">
          <Skeleton className="h-8 w-32 rounded" />
        </div>
        <nav className="flex-1 overflow-y-auto p-4 space-y-1">
          <div className="space-y-1">
            {Array.from({ length: 12 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full rounded-lg" />
            ))}
          </div>
        </nav>
      </div>
    </aside>
  )
}

function DashboardNavSkeleton() {
  return (
    <header className="sticky top-0 z-40 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto flex h-16 items-center justify-between px-4">
        <Skeleton className="h-8 w-32 rounded" />
        <div className="flex flex-1 items-center justify-center">
          <div className="flex gap-4 w-full max-w-3xl">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-24 rounded-lg" />
            ))}
          </div>
        </div>
        <Skeleton className="h-9 w-9 rounded-full" />
      </div>
    </header>
  )
}

export function DashboardShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <Suspense fallback={<DashboardSidebarSkeleton />}>
        <DashboardSidebarWithPathname />
      </Suspense>
      <div className="lg:pl-64 flex flex-col min-h-screen">
        <Suspense fallback={<DashboardNavSkeleton />}>
          <DashboardNavWithPathname />
        </Suspense>
        <main className="flex-1 p-4 lg:p-6">
          {children}
        </main>
      </div>
    </div>
  )
}