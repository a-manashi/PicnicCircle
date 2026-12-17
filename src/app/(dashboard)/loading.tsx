import { Skeleton } from '@/components/ui/skeleton'

export default function DashboardLoading() {
  return (
    <div className="min-h-screen bg-background">
      {/* Sidebar skeleton */}
      <aside className="fixed left-0 top-0 z-50 h-screen border-r bg-background w-64 lg:hidden">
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

      <div className="lg:pl-64 flex flex-col min-h-screen">
        {/* Top nav skeleton */}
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

        {/* Main content skeleton */}
        <main className="flex-1 p-4 lg:p-6">
          <div className="animate-pulse space-y-6">
            <Skeleton className="h-8 w-1/4 rounded" />
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-40 w-full rounded-lg" />
              ))}
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}