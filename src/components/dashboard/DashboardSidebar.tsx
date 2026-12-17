'use client'

import { useState } from 'react'
import Link from 'next/link'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import {
  ChevronDown,
  ChevronRight,
  Users,
  Calendar,
  DollarSign,
  Image,
  MessageSquare,
  Vote,
  FileText,
  Bell,
  Shield,
  LayoutDashboard,
  Settings,
  LogOut,
} from 'lucide-react'
import { signOut } from '@/modules/auth/actions'

interface DashboardSidebarProps {
  pathname: string
}

const navigation = [
  {
    name: 'Dashboard',
    href: '/dashboard',
    icon: LayoutDashboard,
  },
  {
    name: 'Families',
    href: '/dashboard/families',
    icon: Users,
    children: [
      { name: 'My Families', href: '/dashboard/families' },
      { name: 'Create Family', href: '/dashboard/families/new' },
    ],
  },
  {
    name: 'Picnics',
    href: '/dashboard/picnics',
    icon: Calendar,
    children: [
      { name: 'All Picnics', href: '/dashboard/picnics' },
      { name: 'Create Picnic', href: '/dashboard/picnics/new' },
    ],
  },
  {
    name: 'Finance',
    href: '/dashboard/finance',
    icon: DollarSign,
    children: [
      { name: 'Overview', href: '/dashboard/finance' },
      { name: 'Contributions', href: '/dashboard/finance/contributions' },
      { name: 'Expenses', href: '/dashboard/finance/expenses' },
      { name: 'Transactions', href: '/dashboard/finance/transactions' },
    ],
  },
  {
    name: 'Gallery',
    href: '/dashboard/gallery',
    icon: Image,
    children: [
      { name: 'Albums', href: '/dashboard/gallery' },
      { name: 'Upload', href: '/dashboard/gallery/upload' },
    ],
  },
  {
    name: 'Memories',
    href: '/dashboard/memories',
    icon: MessageSquare,
  },
  {
    name: 'Polls',
    href: '/dashboard/polls',
    icon: Vote,
    children: [
      { name: 'Active Polls', href: '/dashboard/polls' },
      { name: 'Create Poll', href: '/dashboard/polls/new' },
    ],
  },
  {
    name: 'Reports',
    href: '/dashboard/reports',
    icon: FileText,
  },
  {
    name: 'Notifications',
    href: '/dashboard/notifications',
    icon: Bell,
  },
  {
    name: 'Admin',
    href: '/dashboard/admin',
    icon: Shield,
    children: [
      { name: 'Users', href: '/dashboard/admin/users' },
      { name: 'Audit Logs', href: '/dashboard/admin/audit' },
      { name: 'Settings', href: '/dashboard/admin/settings' },
    ],
  },
]

export function DashboardSidebar({ pathname }: DashboardSidebarProps) {
  const [collapsed, setCollapsed] = useState(false)

  return (
    <aside
      className={cn(
        'fixed left-0 top-0 z-50 h-screen border-r bg-background transition-all duration-200',
        collapsed ? 'w-16' : 'w-64'
      )}
      aria-label="Sidebar navigation"
    >
      <div className="flex h-full flex-col">
        {/* Logo/Top */}
        <div className={cn('flex h-16 items-center justify-between border-b px-4', collapsed && 'justify-center')}>
          <Link href="/dashboard" className="flex items-center gap-2 font-bold text-xl text-primary">
            {!collapsed && <span>Picnic Circle</span>}
            {collapsed && <span className="text-2xl">PC</span>}
          </Link>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setCollapsed(!collapsed)}
            className="h-8 w-8"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </Button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto p-4 space-y-1" aria-label="Main navigation">
          <ul className="space-y-1" role="menubar">
            {navigation.map((item) => {
              const hasChildren = item.children && item.children.length > 0
              const isActive = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href))
              const isChildActive = hasChildren && item.children.some(child => pathname === child.href)

              const Icon = item.icon

              if (hasChildren) {
                return (
                  <Collapsible key={item.name} open={isActive || isChildActive}>
                    <CollapsibleTrigger
                      className={cn(
                        'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                        (isActive || isChildActive)
                          ? 'bg-primary text-primary-foreground'
                          : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                      )}
                      role="menuitem"
                      aria-expanded={isActive || isChildActive}
                    >
                      <Icon className="h-5 w-5 flex-shrink-0" aria-hidden="true" />
                      {!collapsed && <span className="flex-1 text-left">{item.name}</span>}
                      {!collapsed && (
                        <ChevronDown
                          className={cn(
                            'h-4 w-4 transition-transform duration-200 flex-shrink-0',
                            (isActive || isChildActive) && 'rotate-180'
                          )}
                          aria-hidden="true"
                        />
                      )}
                    </CollapsibleTrigger>
                    <CollapsibleContent className={cn('overflow-hidden transition-all duration-200', collapsed && 'hidden')}>
                      <ul className="mt-1 ml-8 space-y-1" role="menu">
                        {item.children?.map((child) => {
                          const isChildActive = pathname === child.href
                          return (
                            <li key={child.name} role="none">
                              <Link
                                href={child.href}
                                role="menuitem"
                                className={cn(
                                  'flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm transition-colors',
                                  isChildActive
                                    ? 'bg-primary/10 text-primary font-medium'
                                    : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                                )}
                                aria-current={isChildActive ? 'page' : undefined}
                              >
                                {isChildActive && <span className="h-1.5 w-1.5 rounded-full bg-primary" />}
                                <span>{child.name}</span>
                              </Link>
                            </li>
                          )
                        })}
                      </ul>
                    </CollapsibleContent>
                  </Collapsible>
                )
              }

              return (
                <li key={item.name} role="none">
                  <Link
                    href={item.href}
                    role="menuitem"
                    className={cn(
                      'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                    )}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    <Icon className="h-5 w-5 flex-shrink-0" aria-hidden="true" />
                    {!collapsed && <span className="truncate">{item.name}</span>}
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>

        {/* Bottom - User actions */}
        <div className={cn('border-t p-4 space-y-2', collapsed && 'hidden')}>
          <Link
            href="/dashboard/profile"
            className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors"
          >
            <Settings className="h-5 w-5 flex-shrink-0" />
            <span>Settings</span>
          </Link>
          <Button
            variant="ghost"
            className="w-full justify-start gap-3 text-destructive hover:bg-destructive/10"
            onClick={async () => {
              await signOut()
            }}
          >
            <LogOut className="h-5 w-5 flex-shrink-0" />
            <span>Sign out</span>
          </Button>
        </div>
      </div>
    </aside>
  )
}