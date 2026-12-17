'use client'

import { useState, useEffect } from 'react'
import { Plus, DollarSign, RotateCcw, Shield, Edit, Loader2, Filter, X, ChevronDown, ChevronUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Separator } from '@/components/ui/separator'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell, TableCaption } from '@/components/ui/table'
import { toast } from 'sonner'
import {
  createContributionAdjustment,
  getPicnicContributionAdjustments,
  updateContributionAdjustment,
} from '@/modules/picnics/actions'

interface ContributionAdjustment {
  id: string
  picnic_id: string
  contribution_id: string
  family_id: string
  family_name: string | null
  adjustment_type: 'REFUND' | 'WAIVER' | 'CORRECTION' | 'PENALTY'
  amount: number
  reason: string
  approved_by: string | null
  approved_at: string | null
  created_at: string
  updated_at: string
  contribution?: {
    id: string
    amount: number
    status: string
  }
}

interface ContributionAdjustmentsProps {
  picnicId: string
  userRole: 'FAMILY_ADMIN' | 'PICNIC_ADMIN' | 'MEMBER'
  isAdmin: boolean
  isFamilyHead: boolean
  currentFamilyId: string | null
}

export function ContributionAdjustments({ picnicId, userRole, isAdmin, isFamilyHead, currentFamilyId }: ContributionAdjustmentsProps) {
  const [adjustments, setAdjustments] = useState<ContributionAdjustment[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isCreating, setIsCreating] = useState(false)
  const [isUpdating, setIsUpdating] = useState<string | null>(null)
    const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingAdjustment, setEditingAdjustment] = useState<ContributionAdjustment | null>(null)
  const [activeTab, setActiveTab] = useState<'all' | 'refunds' | 'waivers' | 'corrections' | 'penalties'>('all')
  const [filterType, setFilterType] = useState<string>('all')

  // Form state
  const [adjContributionId, setAdjContributionId] = useState('')
  const [adjFamilyId, setAdjFamilyId] = useState('')
  const [adjType, setAdjType] = useState<ContributionAdjustment['adjustment_type']>('REFUND')
  const [adjAmount, setAdjAmount] = useState('')
  const [adjReason, setAdjReason] = useState('')

  const loadData = async () => {
    setIsLoading(true)
    try {
      const result = await getPicnicContributionAdjustments(picnicId)
      if (!result.error) {
        setAdjustments(result.data || [])
      }
    } catch (error) {
      toast.error('Failed to load adjustments')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [picnicId])

  const filteredAdjustments = adjustments.filter(adj => {
    if (filterType === 'all') return true
    return adj.adjustment_type === filterType
  })

  const handleCreateAdjustment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!adjContributionId || !adjAmount || !adjReason.trim()) {
      toast.error('All fields are required')
      return
    }

    setIsCreating(true)
    try {
      const result = await createContributionAdjustment({
        contribution_id: adjContributionId,
        adjustment_type: adjType,
        amount_paise: Math.round(parseFloat(adjAmount) * 100),
        reason: adjReason,
      })

      if (result.error) {
        toast.error(result.error)
        return
      }

      toast.success('Adjustment created')
      setIsDialogOpen(false)
      resetForm()
      loadData()
    } catch (error) {
      toast.error('Failed to create adjustment')
    } finally {
      setIsCreating(false)
    }
  }

  const handleUpdateAdjustment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingAdjustment) return

    setIsUpdating(editingAdjustment.id)
    try {
      const result = await updateContributionAdjustment(editingAdjustment.id, {
        status: 'APPROVED',
      })

      if (result.error) {
        toast.error(result.error)
        return
      }

      toast.success('Adjustment updated')
      setIsDialogOpen(false)
      resetForm()
      loadData()
    } catch (error) {
      toast.error('Failed to update adjustment')
    } finally {
      setIsUpdating(null)
    }
  }

  
  const openEditAdjustment = (adjustment: ContributionAdjustment) => {
    setEditingAdjustment(adjustment)
    setAdjContributionId(adjustment.contribution_id)
    setAdjFamilyId(adjustment.family_id)
    setAdjType(adjustment.adjustment_type)
    setAdjAmount((adjustment.amount / 100).toFixed(2))
    setAdjReason(adjustment.reason)
    setIsDialogOpen(true)
  }

  const resetForm = () => {
    setAdjContributionId('')
    setAdjFamilyId('')
    setAdjType('REFUND')
    setAdjAmount('')
    setAdjReason('')
    setEditingAdjustment(null)
  }

  const formatCurrency = (paise: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(paise / 100)
  }

  const getTypeBadge = (type: ContributionAdjustment['adjustment_type']) => {
    const variants: Record<ContributionAdjustment['adjustment_type'], 'default' | 'secondary' | 'destructive' | 'outline'> = {
      REFUND: 'default',
      WAIVER: 'secondary',
      CORRECTION: 'outline',
      PENALTY: 'destructive',
    }
    const icons: Record<ContributionAdjustment['adjustment_type'], React.ReactNode> = {
      REFUND: <RotateCcw className="h-3 w-3 mr-1" />,
      WAIVER: <Shield className="h-3 w-3 mr-1" />,
      CORRECTION: <Edit className="h-3 w-3 mr-1" />,
      PENALTY: <DollarSign className="h-3 w-3 mr-1" />,
    }
    return (
      <Badge variant={variants[type]} className="gap-1">
        {icons[type]}
        {type}
      </Badge>
    )
  }

  const getTypeLabel = (type: ContributionAdjustment['adjustment_type']) => {
    const labels: Record<ContributionAdjustment['adjustment_type'], string> = {
      REFUND: 'Refund',
      WAIVER: 'Waiver',
      CORRECTION: 'Correction',
      PENALTY: 'Penalty',
    }
    return labels[type]
  }

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto text-muted-foreground" />
          <p className="mt-2 text-muted-foreground">Loading adjustments...</p>
        </CardContent>
      </Card>
    )
  }

  // Count adjustments by type
  const typeCounts = {
    all: adjustments.length,
    refunds: adjustments.filter(a => a.adjustment_type === 'REFUND').length,
    waivers: adjustments.filter(a => a.adjustment_type === 'WAIVER').length,
    corrections: adjustments.filter(a => a.adjustment_type === 'CORRECTION').length,
    penalties: adjustments.filter(a => a.adjustment_type === 'PENALTY').length,
  }

  // Calculate totals by type
  const typeTotals = adjustments.reduce((acc, adj) => {
    const type = adj.adjustment_type.toLowerCase() + 's'
    acc[type] = (acc[type] || 0) + adj.amount
    acc.all = (acc.all || 0) + adj.amount
    return acc
  }, {} as Record<string, number>)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Contribution Adjustments</h2>
          <p className="text-muted-foreground">Manage refunds, waivers, corrections, and penalties</p>
        </div>
        <div className="flex items-center gap-2">
          {isAdmin && (
            <Button onClick={() => { resetForm(); setIsDialogOpen(true); }} className="gap-2">
              <Plus className="h-4 w-4" />
              Add Adjustment
            </Button>
          )}
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-5">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Adjustments</p>
                <p className="text-2xl font-bold">{formatCurrency(typeTotals.all || 0)}</p>
              </div>
              <DollarSign className="h-10 w-10 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Refunds</p>
                <p className="text-2xl font-bold text-green-600">{formatCurrency(typeTotals.refunds || 0)}</p>
              </div>
              <RotateCcw className="h-10 w-10 text-green-600" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Waivers</p>
                <p className="text-2xl font-bold text-blue-600">{formatCurrency(typeTotals.waivers || 0)}</p>
              </div>
              <Shield className="h-10 w-10 text-blue-600" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Corrections</p>
                <p className="text-2xl font-bold text-amber-600">{formatCurrency(typeTotals.corrections || 0)}</p>
              </div>
              <Edit className="h-10 w-10 text-amber-600" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Penalties</p>
                <p className="text-2xl font-bold text-red-600">{formatCurrency(typeTotals.penalties || 0)}</p>
              </div>
              <DollarSign className="h-10 w-10 text-red-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter Tabs */}
      <Tabs value={filterType} onValueChange={(v: string | null) => v ? setFilterType(v) : setFilterType('all')} className="space-y-4">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="all">All ({typeCounts.all})</TabsTrigger>
          <TabsTrigger value="REFUND">Refunds ({typeCounts.refunds})</TabsTrigger>
          <TabsTrigger value="WAIVER">Waivers ({typeCounts.waivers})</TabsTrigger>
          <TabsTrigger value="CORRECTION">Corrections ({typeCounts.corrections})</TabsTrigger>
          <TabsTrigger value="PENALTY">Penalties ({typeCounts.penalties})</TabsTrigger>
        </TabsList>

        {/* Adjustments Table */}
        <TabsContent value={filterType}>
          {filteredAdjustments.length === 0 ? (
            <Card className="text-center py-12">
              <CardContent>
                <Filter className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium mb-2">
                  {filterType === 'all' ? 'No adjustments found' : `No ${getTypeLabel(filterType as ContributionAdjustment['adjustment_type']).toLowerCase()}s found`}
                </h3>
                <p className="text-muted-foreground mb-4">
                  {filterType === 'all'
                    ? 'Create your first adjustment to get started.'
                    : `No ${getTypeLabel(filterType as ContributionAdjustment['adjustment_type']).toLowerCase()}s have been recorded yet.`}
                </p>
                {isAdmin && filterType === 'all' && (
                  <Button onClick={() => { resetForm(); setIsDialogOpen(true); }} className="gap-2">
                    <Plus className="h-4 w-4" />
                    Add Adjustment
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Type</TableHead>
                      <TableHead>Family</TableHead>
                      <TableHead>Contribution</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead>Reason</TableHead>
                      <TableHead>Approved By</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredAdjustments.map((adjustment) => (
                      <TableRow key={adjustment.id}>
                        <TableCell>
                          {getTypeBadge(adjustment.adjustment_type)}
                        </TableCell>
                        <TableCell>
                          {adjustment.family_name || adjustment.family_id}
                        </TableCell>
                        <TableCell>
                          {adjustment.contribution
                            ? `#${adjustment.contribution_id.slice(0, 8)} (${formatCurrency(adjustment.contribution.amount)})`
                            : adjustment.contribution_id.slice(0, 8)}
                        </TableCell>
                        <TableCell className="text-right font-mono">
                          {formatCurrency(adjustment.amount)}
                        </TableCell>
                        <TableCell className="max-w-xs truncate">
                          {adjustment.reason}
                        </TableCell>
                        <TableCell>
                          {adjustment.approved_by
                            ? `#${adjustment.approved_by.slice(0, 8)}`
                            : <span className="text-muted-foreground">Pending</span>}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {new Date(adjustment.created_at).toLocaleDateString()}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            {isAdmin && (
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => openEditAdjustment(adjustment)}
                                disabled={isUpdating === adjustment.id}
                                className="h-8 w-8"
                              >
                                {isUpdating === adjustment.id ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <Edit className="h-4 w-4" />
                                )}
                              </Button>
                            )}
                                                      </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      {/* Adjustment Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={(open) => {
        if (!open) {
          setIsDialogOpen(false)
          resetForm()
        }
      }}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>{editingAdjustment ? 'Edit Adjustment' : 'Create Adjustment'}</DialogTitle>
            <DialogDescription>
              {editingAdjustment
                ? 'Update the adjustment details below.'
                : 'Fill in the details below to create a new contribution adjustment.'}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={editingAdjustment ? handleUpdateAdjustment : handleCreateAdjustment}>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="adj_type">Adjustment Type *</Label>
                <Select value={adjType} onValueChange={(v: string | null) => v ? setAdjType(v as ContributionAdjustment['adjustment_type']) : undefined} disabled={!!(isCreating || isUpdating)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="REFUND">Refund - Return money to family</SelectItem>
                    <SelectItem value="WAIVER">Waiver - Forgive contribution</SelectItem>
                    <SelectItem value="CORRECTION">Correction - Fix amount error</SelectItem>
                    <SelectItem value="PENALTY">Penalty - Late/non-compliance fee</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="adj_contribution">Contribution ID *</Label>
                <Input
                  id="adj_contribution"
                  value={adjContributionId}
                  onChange={(e) => setAdjContributionId(e.target.value)}
                  placeholder="Enter contribution ID"
                  required
                  disabled={!!(isCreating || isUpdating)}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="adj_family">Family ID *</Label>
                <Input
                  id="adj_family"
                  value={adjFamilyId}
                  onChange={(e) => setAdjFamilyId(e.target.value)}
                  placeholder="Enter family ID"
                  required
                  disabled={!!(isCreating || isUpdating)}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="adj_amount">Amount ($) *</Label>
                <Input
                  id="adj_amount"
                  type="number"
                  min="0"
                  step="0.01"
                  value={adjAmount}
                  onChange={(e) => setAdjAmount(e.target.value)}
                  placeholder="0.00"
                  required
                  disabled={!!(isCreating || isUpdating)}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="adj_reason">Reason *</Label>
                <Textarea
                  id="adj_reason"
                  value={adjReason}
                  onChange={(e) => setAdjReason(e.target.value)}
                  placeholder="Explain the reason for this adjustment"
                  rows={3}
                  required
                  disabled={!!(isCreating || isUpdating)}
                />
              </div>
            </div>
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => {
                setIsDialogOpen(false)
                resetForm()
              }} disabled={!!(isCreating || isUpdating)}>
                Cancel
              </Button>
              <Button type="submit" disabled={!!(isCreating || isUpdating) || !adjContributionId || !adjFamilyId || !adjAmount || !adjReason.trim()} className="gap-2">
                {isCreating || isUpdating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {editingAdjustment ? 'Updating...' : 'Creating...'}
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4" />
                    {editingAdjustment ? 'Update Adjustment' : 'Create Adjustment'}
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}