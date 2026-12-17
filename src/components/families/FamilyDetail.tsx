'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Users, Mail, UserPlus, MoreHorizontal, Edit, Trash2, Crown, X, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { toast } from 'sonner'
import { inviteMemberAction, updateMemberRoleAction, resendInvitationAction, removeFamilyMember } from '@/modules/members/actions'

interface Family {
  id: string
  name: string
  description: string | null
  avatar_url: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

interface Member {
  id: string
  user_id: string | null
  family_id: string
  full_name: string
  email: string
  phone: string | null
  avatar_url: string | null
  role: string
  status: string
  joined_at: string | null
  invited_at: string | null
  invitation_token: string | null
  invitation_expires_at: string | null
}

interface FamilyDetailProps {
  family: Family
  members: Member[]
}

const FAMILY_ROLES = [
  { value: 'HEAD', label: 'Head' },
  { value: 'SPOUSE', label: 'Spouse' },
  { value: 'CHILD', label: 'Child' },
  { value: 'DEPENDENT', label: 'Dependent' },
] as const

const INVITE_USER_ROLES = [
  { value: 'MEMBER', label: 'Member' },
  { value: 'PICNIC_ADMIN', label: 'Picnic Admin' },
] as const

const STATUS_LABELS: Record<string, string> = {
  ACTIVE: 'Active',
  INVITED: 'Invited',
  PENDING: 'Pending',
}

const STATUS_COLORS: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  ACTIVE: 'default',
  INVITED: 'secondary',
  PENDING: 'outline',
}

export function FamilyDetail({ family, members }: FamilyDetailProps) {
  const [isInviteOpen, setIsInviteOpen] = useState(false)
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [removeMemberId, setRemoveMemberId] = useState<string | null>(null)
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteName, setInviteName] = useState('')
  const [inviteRole, setInviteRole] = useState<'HEAD' | 'SPOUSE' | 'CHILD' | 'DEPENDENT'>('DEPENDENT')
  const [isInviting, setIsInviting] = useState(false)
  const [updatingRole, setUpdatingRole] = useState<string | null>(null)
  const [isRemoving, setIsRemoving] = useState(false)
  const [resendingId, setResendingId] = useState<string | null>(null)

  const activeMembers = members.filter(m => m.status === 'ACTIVE')
  const invitedMembers = members.filter(m => m.status === 'INVITED' || m.status === 'PENDING')

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsInviting(true)
    // Map family role to user role for invitation
    const userRole = inviteRole === 'HEAD' ? 'MEMBER' : inviteRole === 'SPOUSE' ? 'MEMBER' : 'MEMBER'
    const result = await inviteMemberAction({
      email: inviteEmail,
      role: userRole as 'MEMBER' | 'PICNIC_ADMIN',
      familyId: family.id,
    })
    setIsInviting(false)
    if ('error' in result) {
      const errorMsg = typeof result.error === 'string' ? result.error : result.error.form?.[0] || 'Failed to send invitation'
      toast.error(errorMsg)
      return
    }
    toast.success('Invitation sent successfully')
    setIsInviteOpen(false)
    setInviteEmail('')
    setInviteName('')
    setInviteRole('DEPENDENT')
    window.location.reload()
  }

  const handleRoleChange = async (memberId: string, newRole: string) => {
    setUpdatingRole(memberId)
    const result = await updateMemberRoleAction({
      memberId,
      role: newRole as 'HEAD' | 'SPOUSE' | 'CHILD' | 'DEPENDENT',
    })
    setUpdatingRole(null)
    if ('error' in result) {
      const errorMsg = typeof result.error === 'string' ? result.error : result.error.form?.[0] || 'Failed to update role'
      toast.error(errorMsg)
      return
    }
    toast.success('Role updated successfully')
    window.location.reload()
  }

  const handleRemove = async () => {
    if (!removeMemberId) return
    setIsRemoving(true)
    const result = await removeFamilyMember(removeMemberId)
    setIsRemoving(false)
    if ('error' in result && result.error) {
      const errorMsg = typeof result.error === 'string' ? result.error : result.error.form?.[0] || 'Failed to remove member'
      toast.error(errorMsg)
      return
    }
    toast.success('Member removed successfully')
    setRemoveMemberId(null)
    window.location.reload()
  }

  const handleResendInvitation = async (memberId: string) => {
    setResendingId(memberId)
    const result: { success: true } | { error: string } = await resendInvitationAction(memberId)
    setResendingId(null)
    if ('error' in result && result.error) {
      const errorMsg = typeof result.error === 'string' ? result.error : 'Failed to resend invitation'
      toast.error(errorMsg)
      return
    }
    toast.success('Invitation resent successfully')
    window.location.reload()
  }

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2)
  }

  return (
    <div className="space-y-6">
      {/* Family Header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <Link href="/dashboard/families" className="text-sm text-muted-foreground hover:underline mb-2 inline-block">
            ← Back to Families
          </Link>
          <h1 className="text-3xl font-bold tracking-tight">{family.name}</h1>
          {family.description && (
            <p className="text-muted-foreground mt-1">{family.description}</p>
          )}
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setIsEditOpen(true)}>
            <Edit className="h-4 w-4 mr-2" />
            Edit Family
          </Button>
          <Button onClick={() => setIsInviteOpen(true)} className="gap-2">
            <UserPlus className="h-4 w-4" />
            Invite Member
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Members</p>
                <p className="text-3xl font-bold">{activeMembers.length}</p>
              </div>
              <Users className="h-8 w-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Pending Invites</p>
                <p className="text-3xl font-bold">{invitedMembers.length}</p>
              </div>
              <Mail className="h-8 w-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Family Admins</p>
                <p className="text-3xl font-bold">
                  {activeMembers.filter(m => m.role === 'FAMILY_ADMIN').length}
                </p>
              </div>
              <Crown className="h-8 w-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Active Members */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-lg">Active Members ({activeMembers.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {activeMembers.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">No active members yet</p>
          ) : (
            <div className="space-y-3">
              {activeMembers.map((member) => (
                <div
                  key={member.id}
                  className="flex items-center justify-between p-4 border rounded-lg hover:bg-accent/50 transition-colors"
                >
                  <div className="flex items-center gap-4">
                    <Avatar className="h-10 w-10">
                      {member.avatar_url ? (
                        <AvatarImage src={member.avatar_url} alt={member.full_name} />
                      ) : (
                        <AvatarFallback>{getInitials(member.full_name)}</AvatarFallback>
                      )}
                    </Avatar>
                    <div>
                      <p className="font-medium">{member.full_name}</p>
                      <p className="text-sm text-muted-foreground">{member.email}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge variant={STATUS_COLORS[member.status] || 'default'}>
                      {STATUS_LABELS[member.status] || member.status}
                    </Badge>
                    <Badge variant="secondary" className="capitalize">
                      {member.role.toLowerCase().replace('_', ' ')}
                    </Badge>
                    <Select
                      value={member.role}
                      onValueChange={(value) => value && handleRoleChange(member.id, value)}
                      disabled={updatingRole === member.id}
                    >
                      <SelectTrigger className="w-[140px]">
                        <SelectValue placeholder="Role" />
                      </SelectTrigger>
                      <SelectContent>
                        {FAMILY_ROLES.map((role) => (
                          <SelectItem key={role.value} value={role.value}>
                            {role.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <DropdownMenu>
                      <DropdownMenuTrigger>
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onClick={() => setRemoveMemberId(member.id)}
                          className="text-destructive focus:text-destructive flex items-center gap-2"
                        >
                          <Trash2 className="h-4 w-4" />
                          Remove Member
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Pending Invitations */}
      {invitedMembers.length > 0 && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-lg">Pending Invitations ({invitedMembers.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {invitedMembers.map((member) => (
                <div
                  key={member.id}
                  className="flex items-center justify-between p-4 border rounded-lg bg-muted/50"
                >
                  <div className="flex items-center gap-4">
                    <Avatar className="h-10 w-10">
                      {member.avatar_url ? (
                        <AvatarImage src={member.avatar_url} alt={member.full_name} />
                      ) : (
                        <AvatarFallback>{getInitials(member.full_name || member.email)}</AvatarFallback>
                      )}
                    </Avatar>
                    <div>
                      <p className="font-medium">{member.full_name || 'Pending'}</p>
                      <p className="text-sm text-muted-foreground">{member.email}</p>
                      <p className="text-xs text-muted-foreground">
                        {member.invited_at && (
                          <>
                            Invited {new Date(member.invited_at).toLocaleDateString()}
                            {member.invitation_expires_at && (
                              <>
                                {' '}· Expires{' '}
                                {new Date(member.invitation_expires_at).toLocaleDateString()}
                              </>
                            )}
                          </>
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="capitalize">
                      {member.role.toLowerCase().replace('_', ' ')}
                    </Badge>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleResendInvitation(member.id)}
                      disabled={resendingId === member.id}
                    >
                      {resendingId === member.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        'Resend'
                      )}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setRemoveMemberId(member.id)}
                      className="text-destructive hover:text-destructive"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Invite Member Dialog */}
      <Dialog open={isInviteOpen} onOpenChange={setIsInviteOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Invite Member</DialogTitle>
            <DialogDescription>
              Enter the email address of the person you want to invite to this family.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleInvite}>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="invite-email">Email</Label>
                <Input
                  id="invite-email"
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="member@example.com"
                  required
                  disabled={isInviting}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="invite-name">Full Name (optional)</Label>
                <Input
                  id="invite-name"
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder="John Doe"
                  disabled={isInviting}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="invite-role">Role</Label>
                <Select value={inviteRole} onValueChange={(value) => value && setInviteRole(value as 'HEAD' | 'SPOUSE' | 'CHILD' | 'DEPENDENT')}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select role" />
                  </SelectTrigger>
                  <SelectContent>
                    {INVITE_USER_ROLES.map((role) => (
                      <SelectItem key={role.value} value={role.value}>
                        {role.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setIsInviteOpen(false)} disabled={isInviting}>
                Cancel
              </Button>
              <Button type="submit" disabled={isInviting || !inviteEmail.trim()}>
                {isInviting ? 'Sending...' : 'Send Invitation'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Family Dialog */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Edit Family</DialogTitle>
          </DialogHeader>
          {/* This would need an update action */}
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => setIsEditOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Remove Member Confirmation Dialog */}
      <Dialog open={!!removeMemberId} onOpenChange={(open) => !open && setRemoveMemberId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove Member</DialogTitle>
          </DialogHeader>
          <p className="py-4">Are you sure you want to remove this member from the family? This action cannot be undone.</p>
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => setRemoveMemberId(null)} disabled={isRemoving}>
              Cancel
            </Button>
            <Button type="button" variant="destructive" onClick={handleRemove} disabled={isRemoving}>
              {isRemoving ? 'Removing...' : 'Remove'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}