'use client'

import Link from 'next/link'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { LogOut, User, Settings, Shield, Users, Calendar, DollarSign, Image, MessageSquare, Vote, FileText, Bell } from 'lucide-react'
import { signOut } from '@/modules/auth/actions'

interface DashboardNavProps {
  pathname: string
}

export function DashboardNav({ pathname }: DashboardNavProps) {

  const navigation = [
    { name: 'Dashboard', href: '/dashboard', icon: 'LayoutDashboard' },
    { name: 'Families', href: '/dashboard/families', icon: 'Users', roles: ['SUPER_ADMIN', 'MEMBER'] },
    { name: 'Picnics', href: '/dashboard/picnics', icon: 'Calendar', roles: ['SUPER_ADMIN', 'PICNIC_ADMIN', 'MEMBER'] },
    { name: 'Finance', href: '/dashboard/finance', icon: 'DollarSign', roles: ['SUPER_ADMIN', 'PICNIC_ADMIN'] },
    { name: 'Gallery', href: '/dashboard/gallery', icon: 'Image', roles: ['SUPER_ADMIN', 'PICNIC_ADMIN', 'MEMBER'] },
    { name: 'Memories', href: '/dashboard/memories', icon: 'MessageSquare', roles: ['SUPER_ADMIN', 'PICNIC_ADMIN', 'MEMBER'] },
    { name: 'Polls', href: '/dashboard/polls', icon: 'Vote', roles: ['SUPER_ADMIN', 'PICNIC_ADMIN', 'MEMBER'] },
    { name: 'Reports', href: '/dashboard/reports', icon: 'FileText', roles: ['SUPER_ADMIN', 'PICNIC_ADMIN'] },
    { name: 'Notifications', href: '/dashboard/notifications', icon: 'Bell', roles: ['SUPER_ADMIN', 'PICNIC_ADMIN', 'MEMBER'] },
    { name: 'Admin', href: '/dashboard/admin', icon: 'Shield', roles: ['SUPER_ADMIN'] },
  ]

  // We'll use a client-side approach for roles
  // In a real app, this would come from a context or server component
  const userRoles = ['MEMBER'] // Default

  const filteredNav = navigation.filter(item =>
    !item.roles || item.roles.some(role => userRoles.includes(role))
  )

  return (
    <header className="sticky top-0 z-40 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto flex h-16 items-center justify-between px-4">
        <div className="flex items-center gap-4">
          <Link href="/dashboard" className="flex items-center gap-2 font-bold text-xl text-primary">
            <span className="hidden sm:block">Picnic Circle</span>
            <span className="sm:hidden">PC</span>
          </Link>
        </div>

        <nav className="flex flex-1 items-center justify-between gap-4" aria-label="Main navigation">
          <div className="hidden md:flex md:flex-1 md:items-center md:justify-center">
            <ul className="flex items-center gap-1" role="menubar">
              {filteredNav.map((item) => {
                const Icon = getIcon(item.icon)
                const isActive = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href))
                return (
                  <li key={item.name} role="none">
                    <Link
                      href={item.href}
                      role="menuitem"
                      className={cn(
                        'flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                        isActive
                          ? 'bg-primary text-primary-foreground'
                          : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                      )}
                      aria-current={isActive ? 'page' : undefined}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      <span>{item.name}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>

          <div className="flex items-center gap-2">
            <UserMenu />
          </div>
        </nav>
      </div>
    </header>
  )
}

function getIcon(name: string) {
  const icons: Record<string, React.ComponentType<{ className?: string }>> = {
    LayoutDashboard: () => <div className="h-4 w-4" />,
    Users: Users,
    Calendar: Calendar,
    DollarSign: DollarSign,
    Image: Image,
    MessageSquare: MessageSquare,
    Vote: Vote,
    FileText: FileText,
    Bell: Bell,
    Shield: Shield,
  }
  return icons[name] || (() => <div className="h-4 w-4" />)
}

function UserMenu() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger>
        <Button variant="ghost" className="relative h-9 w-9 rounded-full">
          <Avatar className="h-9 w-9">
            <AvatarImage src="/avatar.png" alt="" />
            <AvatarFallback>U</AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-56" align="end">
        <DropdownMenuLabel className="font-normal">
          <div className="flex flex-col space-y-1">
            <p className="text-sm font-medium leading-none">User Name</p>
            <p className="text-xs leading-none text-muted-foreground">user@example.com</p>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem>
          <Link href="/dashboard/profile" className="flex items-center gap-2">
            <User className="h-4 w-4" />
            <span>Profile</span>
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem>
          <Link href="/dashboard/settings" className="flex items-center gap-2">
            <Settings className="h-4 w-4" />
            <span>Settings</span>
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={async () => {
            await signOut()
          }}
          className="text-destructive focus:text-destructive"
        >
          <LogOut className="h-4 w-4 mr-2" />
          <span>Sign out</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}