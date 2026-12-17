'use client'

import { useState, useEffect } from 'react'
import { Plus, DollarSign, Calculator, Edit, Trash2, Loader2, ArrowUpDown, PieChart, Receipt, ChevronDown, ChevronUp } from 'lucide-react'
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
import { Progress } from '@/components/ui/progress'
import { toast } from 'sonner'
import {
  createBudgetCategory,
  getPicnicBudgetCategories,
  updateBudgetCategory,
  deleteBudgetCategory,
  createBudget,
  updateBudgetEntry,
  deleteBudgetEntry,
  getPicnicBudgets,
  getPicnicBudgetSummary,
} from '@/modules/picnics/actions'

interface BudgetCategory {
  id: string
  picnic_id: string
  name: string
  description: string | null
  allocated_amount: number
  sort_order: number
  created_at: string
  updated_at: string
  budgets?: Budget[]
}

interface Budget {
  id: string
  picnic_id: string
  category_id: string
  family_id: string
  family_name: string | null
  amount: number
  status: 'PENDING' | 'APPROVED' | 'PAID' | 'REJECTED'
  approved_by: string | null
  approved_at: string | null
  notes: string | null
  created_at: string
  updated_at: string
  category?: BudgetCategory
}

interface BudgetSummary {
  total_allocated: number
  total_budgeted: number
  total_approved: number
  total_paid: number
  by_category: Array<{
    category_id: string
    category_name: string
    allocated: number
    budgeted: number
    approved: number
    paid: number
  }>
  by_family: Array<{
    family_id: string
    family_name: string
    budgeted: number
    approved: number
    paid: number
  }>
}

interface BudgetManagementProps {
  picnicId: string
  userRole: 'FAMILY_ADMIN' | 'PICNIC_ADMIN' | 'MEMBER'
  isAdmin: boolean
  isFamilyHead: boolean
  currentFamilyId: string | null
}

export function BudgetManagement({ picnicId, userRole, isAdmin, isFamilyHead, currentFamilyId }: BudgetManagementProps) {
  const [categories, setCategories] = useState<BudgetCategory[]>([])
  const [budgets, setBudgets] = useState<Budget[]>([])
  const [summary, setSummary] = useState<BudgetSummary | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isCreatingCategory, setIsCreatingCategory] = useState(false)
  const [isCreatingBudget, setIsCreatingBudget] = useState(false)
  const [isUpdating, setIsUpdating] = useState<string | null>(null)
  const [isDeleting, setIsDeleting] = useState<string | null>(null)
  const [isCategoryDialogOpen, setIsCategoryDialogOpen] = useState(false)
  const [isBudgetDialogOpen, setIsBudgetDialogOpen] = useState(false)
  const [editingCategory, setEditingCategory] = useState<BudgetCategory | null>(null)
  const [editingBudget, setEditingBudget] = useState<Budget | null>(null)
  const [activeTab, setActiveTab] = useState<'overview' | 'categories' | 'budgets'>('overview')

  // Category form state
  const [catName, setCatName] = useState('')
  const [catDescription, setCatDescription] = useState('')
  const [catAllocatedAmount, setCatAllocatedAmount] = useState('')
  const [catSortOrder, setCatSortOrder] = useState(0)

  // Budget form state
  const [budgetCategoryId, setBudgetCategoryId] = useState('')
  const [budgetFamilyId, setBudgetFamilyId] = useState('')
  const [budgetAmount, setBudgetAmount] = useState('')
  const [budgetStatus, setBudgetStatus] = useState<Budget['status']>('PENDING')
  const [budgetNotes, setBudgetNotes] = useState('')

  const loadData = async () => {
    setIsLoading(true)
    try {
      const [categoriesResult, budgetsResult, summaryResult] = await Promise.all([
        getPicnicBudgetCategories(picnicId),
        getPicnicBudgets(picnicId),
        getPicnicBudgetSummary(picnicId),
      ])

      if (!categoriesResult.error) {
        // Sort by sort_order
        setCategories((categoriesResult.data || []).sort((a, b) => a.sort_order - b.sort_order))
      }
      if (!budgetsResult.error) {
        setBudgets(budgetsResult.data || [])
      }
      if (!summaryResult.error) {
        setSummary(summaryResult.data)
      }
    } catch (error) {
      toast.error('Failed to load budget data')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [picnicId])

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!catName.trim() || !catAllocatedAmount) {
      toast.error('Name and allocated amount are required')
      return
    }

    setIsCreatingCategory(true)
    try {
      const result = await createBudgetCategory({
        picnic_id: picnicId,
        name: catName,
        description: catDescription || undefined,
        allocated_amount_paise: Math.round(parseFloat(catAllocatedAmount) * 100),
        display_order: catSortOrder,
      })

      if (result.error) {
        toast.error(result.error)
        return
      }

      toast.success('Budget category created')
      setIsCategoryDialogOpen(false)
      resetCategoryForm()
      loadData()
    } catch (error) {
      toast.error('Failed to create budget category')
    } finally {
      setIsCreatingCategory(false)
    }
  }

  const handleUpdateCategory = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingCategory) return

    setIsUpdating(editingCategory.id)
    try {
      const result = await updateBudgetCategory(editingCategory.id, {
        name: catName,
        description: catDescription || undefined,
        allocated_amount_paise: Math.round(parseFloat(catAllocatedAmount) * 100),
        display_order: catSortOrder,
      })

      if (result.error) {
        toast.error(result.error)
        return
      }

      toast.success('Budget category updated')
      setIsCategoryDialogOpen(false)
      resetCategoryForm()
      loadData()
    } catch (error) {
      toast.error('Failed to update budget category')
    } finally {
      setIsUpdating(null)
    }
  }

  const handleDeleteCategory = async (id: string) => {
    if (!confirm('Delete this budget category? This will also delete associated budgets.')) return

    setIsDeleting(id)
    try {
      const result = await deleteBudgetCategory(id)
      if (result.error) {
        toast.error(result.error)
        return
      }
      toast.success('Budget category deleted')
      loadData()
    } catch (error) {
      toast.error('Failed to delete budget category')
    } finally {
      setIsDeleting(null)
    }
  }

  const handleCreateBudget = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!budgetCategoryId || !budgetFamilyId || !budgetAmount) {
      toast.error('Category, family, and amount are required')
      return
    }

    setIsCreatingBudget(true)
    try {
      const result = await createBudget({
        picnic_id: picnicId,
        category_id: budgetCategoryId,
        family_id: budgetFamilyId,
        amount: Math.round(parseFloat(budgetAmount) * 100),
        status: budgetStatus,
        notes: budgetNotes || undefined,
      })

      if (result.error) {
        toast.error(result.error)
        return
      }

      toast.success('Budget entry created')
      setIsBudgetDialogOpen(false)
      resetBudgetForm()
      loadData()
    } catch (error) {
      toast.error('Failed to create budget entry')
    } finally {
      setIsCreatingBudget(false)
    }
  }

  const handleUpdateBudget = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingBudget) return

    setIsUpdating(editingBudget.id)
    try {
      const result = await updateBudgetEntry(editingBudget.id, {
        category_id: budgetCategoryId,
        family_id: budgetFamilyId,
        amount: Math.round(parseFloat(budgetAmount) * 100),
        status: budgetStatus,
        notes: budgetNotes || undefined,
      })

      if (result.error) {
        toast.error(result.error)
        return
      }

      toast.success('Budget entry updated')
      setIsBudgetDialogOpen(false)
      resetBudgetForm()
      loadData()
    } catch (error) {
      toast.error('Failed to update budget entry')
    } finally {
      setIsUpdating(null)
    }
  }

  const handleDeleteBudget = async (id: string) => {
    if (!confirm('Delete this budget entry?')) return

    setIsDeleting(id)
    try {
      const result = await deleteBudgetEntry(id)
      if (result.error) {
        toast.error(result.error)
        return
      }
      toast.success('Budget entry deleted')
      loadData()
    } catch (error) {
      toast.error('Failed to delete budget entry')
    } finally {
      setIsDeleting(null)
    }
  }

  const openEditCategory = (category: BudgetCategory) => {
    setEditingCategory(category)
    setCatName(category.name)
    setCatDescription(category.description || '')
    setCatAllocatedAmount((category.allocated_amount / 100).toFixed(2))
    setCatSortOrder(category.sort_order)
    setIsCategoryDialogOpen(true)
  }

  const openEditBudget = (budget: Budget) => {
    setEditingBudget(budget)
    setBudgetCategoryId(budget.category_id)
    setBudgetFamilyId(budget.family_id)
    setBudgetAmount((budget.amount / 100).toFixed(2))
    setBudgetStatus(budget.status)
    setBudgetNotes(budget.notes || '')
    setIsBudgetDialogOpen(true)
  }

  const resetCategoryForm = () => {
    setCatName('')
    setCatDescription('')
    setCatAllocatedAmount('')
    setCatSortOrder(categories.length)
    setEditingCategory(null)
  }

  const resetBudgetForm = () => {
    setBudgetCategoryId('')
    setBudgetFamilyId('')
    setBudgetAmount('')
    setBudgetStatus('PENDING')
    setBudgetNotes('')
    setEditingBudget(null)
  }

  const formatCurrency = (paise: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(paise / 100)
  }

  const getStatusBadge = (status: Budget['status']) => {
    const variants: Record<Budget['status'], 'default' | 'secondary' | 'destructive' | 'outline'> = {
      PENDING: 'outline',
      APPROVED: 'default',
      PAID: 'secondary',
      REJECTED: 'destructive',
    }
    return <Badge variant={variants[status]}>{status}</Badge>
  }

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto text-muted-foreground" />
          <p className="mt-2 text-muted-foreground">Loading budget...</p>
        </CardContent>
      </Card>
    )
  }

  // Calculate category progress
  const categoryProgress = categories.map(cat => {
    const catBudgets = budgets.filter(b => b.category_id === cat.id)
    const budgeted = catBudgets.reduce((sum, b) => sum + b.amount, 0)
    const approved = catBudgets.filter(b => b.status === 'APPROVED' || b.status === 'PAID').reduce((sum, b) => sum + b.amount, 0)
    const paid = catBudgets.filter(b => b.status === 'PAID').reduce((sum, b) => sum + b.amount, 0)
    return { category: cat, budgeted, approved, paid }
  })

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Budget Management</h2>
          <p className="text-muted-foreground">Manage budget categories and family allocations</p>
        </div>
        <div className="flex items-center gap-2">
          {isAdmin && (
            <Button onClick={() => { resetCategoryForm(); setIsCategoryDialogOpen(true); }} className="gap-2">
              <Plus className="h-4 w-4" />
              Add Category
            </Button>
          )}
          {(isAdmin || isFamilyHead) && (
            <Button onClick={() => { resetBudgetForm(); setIsBudgetDialogOpen(true); }} className="gap-2">
              <Plus className="h-4 w-4" />
              Add Budget Entry
            </Button>
          )}
        </div>
      </div>

      {/* Summary Cards */}
      {summary && (
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Total Allocated</p>
                  <p className="text-2xl font-bold">{formatCurrency(summary.total_allocated)}</p>
                </div>
                <PieChart className="h-10 w-10 text-muted-foreground" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Total Budgeted</p>
                  <p className="text-2xl font-bold">{formatCurrency(summary.total_budgeted)}</p>
                </div>
                <Calculator className="h-10 w-10 text-muted-foreground" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Approved</p>
                  <p className="text-2xl font-bold text-green-600">{formatCurrency(summary.total_approved)}</p>
                </div>
                <Receipt className="h-10 w-10 text-muted-foreground" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Paid</p>
                  <p className="text-2xl font-bold text-blue-600">{formatCurrency(summary.total_paid)}</p>
                </div>
                <DollarSign className="h-10 w-10 text-muted-foreground" />
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Progress by Category */}
      {summary && categories.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Budget Progress by Category</CardTitle>
            <CardDescription>Track allocation vs actual budgets</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {categoryProgress.map(({ category, budgeted, approved, paid }) => {
                const allocated = category.allocated_amount
                const budgetedPct = allocated > 0 ? Math.min((budgeted / allocated) * 100, 100) : 0
                const approvedPct = allocated > 0 ? Math.min((approved / allocated) * 100, 100) : 0
                const paidPct = allocated > 0 ? Math.min((paid / allocated) * 100, 100) : 0

                return (
                  <div key={category.id} className="space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium">{category.name}</span>
                      <span className="text-muted-foreground">
                        {formatCurrency(budgeted)} / {formatCurrency(allocated)}
                      </span>
                    </div>
                    <Progress value={budgetedPct} className="h-2" />
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>Approved: {formatCurrency(approved)} ({approvedPct.toFixed(0)}%)</span>
                      <span>Paid: {formatCurrency(paid)} ({paidPct.toFixed(0)}%)</span>
                    </div>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
      )}

      <Tabs value={activeTab} onValueChange={(v: string) => setActiveTab(v as 'overview' | 'categories' | 'budgets')} className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="categories">Categories ({categories.length})</TabsTrigger>
          <TabsTrigger value="budgets">Budget Entries ({budgets.length})</TabsTrigger>
        </TabsList>

        {/* Categories Tab */}
        <TabsContent value="categories">
          {categories.length === 0 ? (
            <Card className="text-center py-12">
              <CardContent>
                <Calculator className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium mb-2">No budget categories</h3>
                <p className="text-muted-foreground mb-4">
                  Create budget categories to organize picnic expenses.
                </p>
                {isAdmin && (
                  <Button onClick={() => { resetCategoryForm(); setIsCategoryDialogOpen(true); }} className="gap-2">
                    <Plus className="h-4 w-4" />
                    Create Category
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {categories.map((category) => {
                const catBudgets = budgets.filter(b => b.category_id === category.id)
                const budgeted = catBudgets.reduce((sum, b) => sum + b.amount, 0)
                const progress = category.allocated_amount > 0
                  ? Math.min((budgeted / category.allocated_amount) * 100, 100)
                  : 0

                return (
                  <Card key={category.id}>
                    <CardContent className="pt-6">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="font-semibold">{category.name}</h4>
                            <Badge variant="outline">{catBudgets.length} entries</Badge>
                          </div>
                          {category.description && (
                            <p className="text-sm text-muted-foreground mt-1">{category.description}</p>
                          )}
                          <div className="flex items-center gap-4 mt-3 text-sm text-muted-foreground">
                            <span>Allocated: {formatCurrency(category.allocated_amount)}</span>
                            <span>Budgeted: {formatCurrency(budgeted)}</span>
                          </div>
                          <Progress value={progress} className="mt-2 h-2 w-full max-w-xs" />
                        </div>
                        {isAdmin && (
                          <div className="flex items-center gap-2 shrink-0">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => openEditCategory(category)}
                              disabled={isUpdating === category.id}
                              className="h-8 w-8"
                            >
                              {isUpdating === category.id ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Edit className="h-4 w-4" />
                              )}
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDeleteCategory(category.id)}
                              disabled={isDeleting === category.id}
                              className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                            >
                              {isDeleting === category.id ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Trash2 className="h-4 w-4" />
                              )}
                            </Button>
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}
        </TabsContent>

        {/* Budgets Tab */}
        <TabsContent value="budgets">
          {budgets.length === 0 ? (
            <Card className="text-center py-12">
              <CardContent>
                <Receipt className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium mb-2">No budget entries</h3>
                <p className="text-muted-foreground mb-4">
                  Add budget entries for each family and category.
                </p>
                {(isAdmin || isFamilyHead) && (
                  <Button onClick={() => { resetBudgetForm(); setIsBudgetDialogOpen(true); }} className="gap-2">
                    <Plus className="h-4 w-4" />
                    Add Budget Entry
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {budgets.map((budget) => {
                const category = categories.find(c => c.id === budget.category_id)
                return (
                  <Card key={budget.id}>
                    <CardContent className="pt-6">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="font-semibold">{category?.name || 'Unknown Category'}</h4>
                            {getStatusBadge(budget.status)}
                          </div>
                          <p className="text-sm text-muted-foreground mt-1">
                            Family: {budget.family_name || budget.family_id}
                          </p>
                          <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground">
                            <span>Amount: {formatCurrency(budget.amount)}</span>
                            {budget.notes && <span>{budget.notes}</span>}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {(isAdmin || isFamilyHead) && (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => openEditBudget(budget)}
                              disabled={isUpdating === budget.id}
                              className="h-8 w-8"
                            >
                              {isUpdating === budget.id ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Edit className="h-4 w-4" />
                              )}
                            </Button>
                          )}
                          {(isAdmin || (isFamilyHead && budget.family_id === currentFamilyId)) && (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDeleteBudget(budget.id)}
                              disabled={isDeleting === budget.id}
                              className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                            >
                              {isDeleting === budget.id ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Trash2 className="h-4 w-4" />
                              )}
                            </Button>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Category Dialog */}
      <Dialog open={isCategoryDialogOpen} onOpenChange={(open) => {
        if (!open) {
          setIsCategoryDialogOpen(false)
          resetCategoryForm()
        }
      }}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>{editingCategory ? 'Edit Budget Category' : 'Create Budget Category'}</DialogTitle>
            <DialogDescription>
              {editingCategory
                ? 'Update the budget category details below.'
                : 'Fill in the details below to create a new budget category.'}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={editingCategory ? handleUpdateCategory : handleCreateCategory}>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="cat_name">Category Name *</Label>
                <Input
                  id="cat_name"
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="e.g., Food & Beverages"
                  required
                  disabled={!!(isCreatingCategory || isUpdating)}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="cat_description">Description</Label>
                <Textarea
                  id="cat_description"
                  value={catDescription}
                  onChange={(e) => setCatDescription(e.target.value as string)}
                  placeholder="Optional description"
                  rows={3}
                  disabled={!!(isCreatingCategory || isUpdating)}
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="cat_allocated">Allocated Amount ($) *</Label>
                  <Input
                    id="cat_allocated"
                    type="number"
                    min="0"
                    step="0.01"
                    value={catAllocatedAmount}
                    onChange={(e) => setCatAllocatedAmount(e.target.value)}
                    placeholder="0.00"
                    required
                    disabled={!!(isCreatingCategory || isUpdating)}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="cat_sort">Sort Order</Label>
                  <Input
                    id="cat_sort"
                    type="number"
                    min="0"
                    value={catSortOrder}
                    onChange={(e) => setCatSortOrder(parseInt(e.target.value) || 0)}
                    disabled={!!(isCreatingCategory || isUpdating)}
                  />
                </div>
              </div>
            </div>
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => {
                setIsCategoryDialogOpen(false)
                resetCategoryForm()
              }} disabled={!!(isCreatingCategory || isUpdating)}>
                Cancel
              </Button>
              <Button type="submit" disabled={!!(isCreatingCategory || isUpdating) || !catName.trim() || !catAllocatedAmount} className="gap-2">
                {isCreatingCategory || isUpdating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {editingCategory ? 'Updating...' : 'Creating...'}
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4" />
                    {editingCategory ? 'Update Category' : 'Create Category'}
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Budget Dialog */}
      <Dialog open={isBudgetDialogOpen} onOpenChange={(open) => {
        if (!open) {
          setIsBudgetDialogOpen(false)
          resetBudgetForm()
        }
      }}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>{editingBudget ? 'Edit Budget Entry' : 'Add Budget Entry'}</DialogTitle>
            <DialogDescription>
              {editingBudget
                ? 'Update the budget entry details below.'
                : 'Fill in the details below to add a new budget entry.'}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={editingBudget ? handleUpdateBudget : handleCreateBudget}>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="budget_category">Category *</Label>
                <Select value={budgetCategoryId} onValueChange={(value) => setBudgetCategoryId(value ?? '')} disabled={!!(isCreatingBudget || isUpdating)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((cat) => (
                      <SelectItem key={cat.id} value={cat.id}>{cat.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="budget_family">Family *</Label>
                <Input
                  id="budget_family"
                  value={budgetFamilyId}
                  onChange={(e) => setBudgetFamilyId(e.target.value)}
                  placeholder="Family ID"
                  required
                  disabled={!!(isCreatingBudget || isUpdating)}
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="budget_amount">Amount ($) *</Label>
                  <Input
                    id="budget_amount"
                    type="number"
                    min="0"
                    step="0.01"
                    value={budgetAmount}
                    onChange={(e) => setBudgetAmount(e.target.value)}
                    placeholder="0.00"
                    required
                    disabled={!!(isCreatingBudget || isUpdating)}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="budget_status">Status</Label>
                  <Select value={budgetStatus} onValueChange={(value) => setBudgetStatus(value ?? 'PENDING')} disabled={!!(isCreatingBudget || isUpdating)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="PENDING">Pending</SelectItem>
                      <SelectItem value="APPROVED">Approved</SelectItem>
                      <SelectItem value="PAID">Paid</SelectItem>
                      <SelectItem value="REJECTED">Rejected</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="budget_notes">Notes</Label>
                <Textarea
                  id="budget_notes"
                  value={budgetNotes}
                  onChange={(e) => setBudgetNotes(e.target.value as string)}
                  placeholder="Optional notes"
                  rows={2}
                  disabled={!!(isCreatingBudget || isUpdating)}
                />
              </div>
            </div>
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => {
                setIsBudgetDialogOpen(false)
                resetBudgetForm()
              }} disabled={!!(isCreatingBudget || isUpdating)}>
                Cancel
              </Button>
              <Button type="submit" disabled={!!(isCreatingBudget || isUpdating) || !budgetCategoryId || !budgetFamilyId || !budgetAmount} className="gap-2">
                {isCreatingBudget || isUpdating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {editingBudget ? 'Updating...' : 'Creating...'}
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4" />
                    {editingBudget ? 'Update Entry' : 'Add Budget Entry'}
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