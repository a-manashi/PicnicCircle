'use client'

import { useState, useEffect } from 'react'
import { Plus, Utensils, Edit, Trash2, Loader2, ChevronLeft, ChevronRight, CheckCircle2, Circle } from 'lucide-react'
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
import { toast } from 'sonner'
import {
  createMenuItem,
  getPicnicMenu,
  updateMenuItem,
  deleteMenuItem,
} from '@/modules/picnics/actions'

interface MenuItem {
  id: string
  picnic_id: string
  name: string
  description: string | null
  category: 'APPETIZER' | 'MAIN' | 'DESSERT' | 'DRINK' | 'SNACK' | 'OTHER'
  is_potluck: boolean
  assigned_to: string | null
  assigned_to_name: string | null
  quantity: number | null
  unit: string | null
  estimated_cost: number | null
  allergens: string[] | null
  dietary_tags: string[] | null
  sort_order: number
  created_at: string
  updated_at: string
}

interface MenuManagementProps {
  picnicId: string
  userRole: 'FAMILY_ADMIN' | 'PICNIC_ADMIN' | 'MEMBER'
  isAdmin: boolean
  currentUserId: string
  currentUserName: string
}

const CATEGORY_LABELS: Record<MenuItem['category'], string> = {
  APPETIZER: 'Appetizer',
  MAIN: 'Main Course',
  DESSERT: 'Dessert',
  DRINK: 'Drink',
  SNACK: 'Snack',
  OTHER: 'Other',
}

const CATEGORY_ICONS: Record<MenuItem['category'], React.ReactNode> = {
  APPETIZER: <Utensils className="h-3 w-3" />,
  MAIN: <Utensils className="h-3 w-3" />,
  DESSERT: <Utensils className="h-3 w-3" />,
  DRINK: <Utensils className="h-3 w-3" />,
  SNACK: <Utensils className="h-3 w-3" />,
  OTHER: <Utensils className="h-3 w-3" />,
}

const CATEGORY_COLORS: Record<MenuItem['category'], 'default' | 'secondary' | 'destructive' | 'outline'> = {
  APPETIZER: 'default',
  MAIN: 'secondary',
  DESSERT: 'default',
  DRINK: 'outline',
  SNACK: 'outline',
  OTHER: 'outline',
}

const CATEGORY_ORDER = ['APPETIZER', 'MAIN', 'DESSERT', 'DRINK', 'SNACK', 'OTHER'] as const

export function MenuManagement({ picnicId, userRole, isAdmin, currentUserId, currentUserName }: MenuManagementProps) {
  const [menuItems, setMenuItems] = useState<MenuItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isCreating, setIsCreating] = useState(false)
  const [isUpdating, setIsUpdating] = useState<string | null>(null)
  const [isDeleting, setIsDeleting] = useState<string | null>(null)
  const [isClaiming, setIsClaiming] = useState<string | null>(null)
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null)
  const [activeTab, setActiveTab] = useState<'all' | 'my-items' | 'unassigned'>('all')

  // Form state
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState<MenuItem['category']>('MAIN')
  const [isPotluck, setIsPotluck] = useState(true)
  const [quantity, setQuantity] = useState('')
  const [unit, setUnit] = useState('')
  const [estimatedCost, setEstimatedCost] = useState('')
  const [allergens, setAllergens] = useState<string[]>([])
  const [allergenInput, setAllergenInput] = useState('')
  const [dietaryTags, setDietaryTags] = useState<string[]>([])
  const [dietaryTagInput, setDietaryTagInput] = useState('')
  const [sortOrder, setSortOrder] = useState(0)

  const loadMenuItems = async () => {
    setIsLoading(true)
    try {
      const result = await getPicnicMenu(picnicId)
      if (!result.error) {
        // Sort by category order, then sort_order
        const sorted = (result.data || []).sort((a, b) => {
          const catA = CATEGORY_ORDER.indexOf(a.category)
          const catB = CATEGORY_ORDER.indexOf(b.category)
          if (catA !== catB) return catA - catB
          return a.sort_order - b.sort_order
        })
        setMenuItems(sorted)
      }
    } catch (error) {
      toast.error('Failed to load menu items')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadMenuItems()
  }, [picnicId])

  const handleCreateItem = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      toast.error('Item name is required')
      return
    }

    setIsCreating(true)
    try {
      const result = await createMenuItem({
        picnic_id: picnicId,
        name,
        description: description || undefined,
        category,
        is_potluck: isPotluck,
        quantity: quantity ? parseInt(quantity) : undefined,
        unit: unit || undefined,
        estimated_cost_paise: estimatedCost ? Math.round(parseFloat(estimatedCost) * 100) : undefined,
        dietary_tags: dietaryTags.length > 0 ? dietaryTags : undefined,
      })

      if (result.error) {
        toast.error(result.error)
        return
      }

      toast.success('Menu item added')
      setIsCreateDialogOpen(false)
      resetForm()
      loadMenuItems()
    } catch (error) {
      toast.error('Failed to add menu item')
    } finally {
      setIsCreating(false)
    }
  }

  const handleUpdateItem = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingItem) return

    setIsUpdating(editingItem.id)
    try {
      const result = await updateMenuItem(editingItem.id, {
        name,
        description: description || undefined,
        category,
        is_potluck: isPotluck,
        quantity: quantity ? parseInt(quantity) : undefined,
        unit: unit || undefined,
        estimated_cost_paise: estimatedCost ? Math.round(parseFloat(estimatedCost) * 100) : undefined,
        dietary_tags: dietaryTags.length > 0 ? dietaryTags : undefined,
      })

      if (result.error) {
        toast.error(result.error)
        return
      }

      toast.success('Menu item updated')
      setIsEditDialogOpen(false)
      resetForm()
      loadMenuItems()
    } catch (error) {
      toast.error('Failed to update menu item')
    } finally {
      setIsUpdating(null)
    }
  }

  const handleDeleteItem = async (id: string) => {
    if (!confirm('Delete this menu item?')) return

    setIsDeleting(id)
    try {
      const result = await deleteMenuItem(id)
      if (result.error) {
        toast.error(result.error)
        return
      }
      toast.success('Menu item deleted')
      loadMenuItems()
    } catch (error) {
      toast.error('Failed to delete menu item')
    } finally {
      setIsDeleting(null)
    }
  }

  const handleClaimItem = async (item: MenuItem) => {
    if (item.assigned_to) {
      // Unclaim
      setIsClaiming(item.id)
      try {
        const result = await updateMenuItem(item.id, { assigned_to: undefined })
        if (result.error) {
          toast.error(result.error)
          return
        }
        toast.success('Item unclaimed')
        loadMenuItems()
      } catch (error) {
        toast.error('Failed to unclaim item')
      } finally {
        setIsClaiming(null)
      }
    } else {
      // Claim
      setIsClaiming(item.id)
      try {
        const result = await updateMenuItem(item.id, { assigned_to: currentUserId })
        if (result.error) {
          toast.error(result.error)
          return
        }
        toast.success('Item claimed!')
        loadMenuItems()
      } catch (error) {
        toast.error('Failed to claim item')
      } finally {
        setIsClaiming(null)
      }
    }
  }

  const openEditDialog = (item: MenuItem) => {
    setEditingItem(item)
    setName(item.name)
    setDescription(item.description || '')
    setCategory(item.category)
    setIsPotluck(item.is_potluck)
    setQuantity(item.quantity?.toString() || '')
    setUnit(item.unit || '')
    setEstimatedCost(item.estimated_cost ? (item.estimated_cost / 100).toFixed(2) : '')
    setAllergens(item.allergens || [])
    setDietaryTags(item.dietary_tags || [])
    setSortOrder(item.sort_order)
    setIsEditDialogOpen(true)
  }

  const resetForm = () => {
    setName('')
    setDescription('')
    setCategory('MAIN')
    setIsPotluck(true)
    setQuantity('')
    setUnit('')
    setEstimatedCost('')
    setAllergens([])
    setAllergenInput('')
    setDietaryTags([])
    setDietaryTagInput('')
    setSortOrder(menuItems.length)
    setEditingItem(null)
  }

  const addAllergen = (e: React.FormEvent) => {
    e.preventDefault()
    if (allergenInput.trim() && !allergens.includes(allergenInput.trim())) {
      setAllergens([...allergens, allergenInput.trim()])
      setAllergenInput('')
    }
  }

  const removeAllergen = (allergen: string) => {
    setAllergens(allergens.filter(a => a !== allergen))
  }

  const addDietaryTag = (e: React.FormEvent) => {
    e.preventDefault()
    if (dietaryTagInput.trim() && !dietaryTags.includes(dietaryTagInput.trim())) {
      setDietaryTags([...dietaryTags, dietaryTagInput.trim()])
      setDietaryTagInput('')
    }
  }

  const removeDietaryTag = (tag: string) => {
    setDietaryTags(dietaryTags.filter(t => t !== tag))
  }

  // Filter items based on active tab
  const filteredItems = menuItems.filter((item) => {
    if (activeTab === 'my-items') return item.assigned_to === currentUserId
    if (activeTab === 'unassigned') return !item.assigned_to && item.is_potluck
    return true
  })

  // Group by category
  const groupedItems = filteredItems.reduce((acc, item) => {
    if (!acc[item.category]) acc[item.category] = []
    acc[item.category].push(item)
    return acc
  }, {} as Record<MenuItem['category'], MenuItem[]>)

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto text-muted-foreground" />
          <p className="mt-2 text-muted-foreground">Loading menu...</p>
        </CardContent>
      </Card>
    )
  }

  const totalItems = menuItems.length
  const myItems = menuItems.filter(i => i.assigned_to === currentUserId).length
  const unassignedItems = menuItems.filter(i => !i.assigned_to && i.is_potluck).length

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Menu Planning</h2>
          <p className="text-muted-foreground">Manage food items and potluck assignments</p>
        </div>
        <div className="flex items-center gap-2">
          {isAdmin && (
            <Button onClick={() => { resetForm(); setIsCreateDialogOpen(true); }} className="gap-2">
              <Plus className="h-4 w-4" />
              Add Menu Item
            </Button>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="flex flex-wrap gap-4">
        <Badge variant="outline" className="gap-1 px-3 py-1.5">
          <Utensils className="h-3 w-3" />
          Total: {totalItems}
        </Badge>
        <Badge variant="secondary" className="gap-1 px-3 py-1.5">
          <CheckCircle2 className="h-3 w-3" />
          My Items: {myItems}
        </Badge>
        <Badge variant="outline" className="gap-1 px-3 py-1.5">
          <Circle className="h-3 w-3" />
          Available: {unassignedItems}
        </Badge>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={(v) => { if (v) setActiveTab(v as typeof activeTab) }} className="space-y-4">
        <TabsList>
          <TabsTrigger value="all">All Items</TabsTrigger>
          <TabsTrigger value="my-items">My Items</TabsTrigger>
          <TabsTrigger value="unassigned" disabled={unassignedItems === 0}>
            Available ({unassignedItems})
          </TabsTrigger>
        </TabsList>

        {filteredItems.length === 0 ? (
          <Card className="text-center py-12">
            <CardContent>
              <Utensils className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium mb-2">
                {activeTab === 'my-items' ? 'You haven\'t claimed any items' :
                 activeTab === 'unassigned' ? 'All items claimed!' : 'No menu items yet'}
              </h3>
              <p className="text-muted-foreground mb-4">
                {activeTab === 'my-items' ? 'Browse available items to claim something to bring.' :
                 activeTab === 'unassigned' ? 'Everything has been claimed by attendees.' :
                 'Create your first menu item to start planning the picnic menu.'}
              </p>
              {isAdmin && activeTab === 'all' && (
                <Button onClick={() => { resetForm(); setIsCreateDialogOpen(true); }} className="gap-2">
                  <Plus className="h-4 w-4" />
                  Add Menu Item
                </Button>
              )}
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            {CATEGORY_ORDER.map((cat) => {
              const items = groupedItems[cat]
              if (!items || items.length === 0) return null

              return (
                <Card key={cat}>
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-lg flex items-center gap-2">
                        {CATEGORY_ICONS[cat]}
                        {CATEGORY_LABELS[cat]}
                      </CardTitle>
                      <Badge variant="outline">{items.length} item{items.length !== 1 ? 's' : ''}</Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {items.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-start gap-4 p-4 bg-background border rounded-lg transition-shadow hover:shadow-sm"
                        >
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-4">
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <h4 className="font-medium">{item.name}</h4>
                                  {item.is_potluck && (
                                    <Badge variant="outline" className="gap-1 text-xs">
                                      Potluck
                                    </Badge>
                                  )}
                                </div>
                                {item.description && (
                                  <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{item.description}</p>
                                )}
                                <div className="flex flex-wrap items-center gap-4 mt-2 text-sm text-muted-foreground">
                                  {item.quantity && item.unit && (
                                    <span>Qty: {item.quantity} {item.unit}</span>
                                  )}
                                  {item.estimated_cost && (
                                    <span>Est. ${(item.estimated_cost / 100).toFixed(2)}</span>
                                  )}
                                  {item.allergens && item.allergens.length > 0 && (
                                    <span className="flex items-center gap-1">
                                      {item.allergens.slice(0, 3).map(a => (
                                        <Badge key={a} variant="outline" className="text-xs h-4 px-2">
                                          {a}
                                        </Badge>
                                      ))}
                                      {item.allergens.length > 3 && (
                                        <Badge variant="outline" className="text-xs h-4 px-2">
                                          +{item.allergens.length - 3}
                                        </Badge>
                                      )}
                                    </span>
                                  )}
                                  {item.dietary_tags && item.dietary_tags.length > 0 && (
                                    <span className="flex items-center gap-1">
                                      {item.dietary_tags.slice(0, 3).map(t => (
                                        <Badge key={t} variant="secondary" className="text-xs h-4 px-2">
                                          {t}
                                        </Badge>
                                      ))}
                                      {item.dietary_tags.length > 3 && (
                                        <Badge variant="secondary" className="text-xs h-4 px-2">
                                          +{item.dietary_tags.length - 3}
                                        </Badge>
                                      )}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                {item.assigned_to ? (
                                  <div className="flex items-center gap-2">
                                    <Badge
                                      variant={item.assigned_to === currentUserId ? 'default' : 'outline'}
                                      className="gap-1"
                                    >
                                      {item.assigned_to === currentUserId ? (
                                        <CheckCircle2 className="h-3 w-3" />
                                      ) : (
                                        <Circle className="h-3 w-3" />
                                      )}
                                      {item.assigned_to === currentUserId ? 'You' : item.assigned_to_name || 'Assigned'}
                                    </Badge>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      onClick={() => handleClaimItem(item)}
                                      disabled={!!(isClaiming === item.id)}
                                      className="h-8 w-8"
                                    >
                                      {isClaiming === item.id ? (
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                      ) : (
                                        item.assigned_to === currentUserId ? (
                                          <ChevronLeft className="h-4 w-4" />
                                        ) : (
                                          <ChevronRight className="h-4 w-4" />
                                        )
                                      )}
                                    </Button>
                                  </div>
                                ) : (
                                  item.is_potluck && (
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      onClick={() => handleClaimItem(item)}
                                      disabled={!!(isClaiming === item.id)}
                                      className="gap-1"
                                    >
                                      {isClaiming === item.id ? (
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                      ) : (
                                        <Plus className="h-4 w-4" />
                                      )}
                                      Claim
                                    </Button>
                                  )
                                )}
                                {isAdmin && (
                                  <>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      onClick={() => openEditDialog(item)}
                                      disabled={!!(isUpdating === item.id)}
                                      className="h-8 w-8"
                                    >
                                      {isUpdating === item.id ? (
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                      ) : (
                                        <Edit className="h-4 w-4" />
                                      )}
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      onClick={() => handleDeleteItem(item.id)}
                                      disabled={!!(isDeleting === item.id)}
                                      className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                                    >
                                      {isDeleting === item.id ? (
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                      ) : (
                                        <Trash2 className="h-4 w-4" />
                                      )}
                                    </Button>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
      </Tabs>

      {/* Create/Edit Dialog */}
      <Dialog open={isCreateDialogOpen || isEditDialogOpen} onOpenChange={(open) => {
        if (!open) {
          setIsCreateDialogOpen(false)
          setIsEditDialogOpen(false)
          resetForm()
        }
      }}>
        <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{isEditDialogOpen ? 'Edit Menu Item' : 'Add Menu Item'}</DialogTitle>
            <DialogDescription>
              {isEditDialogOpen
                ? 'Update the menu item details below.'
                : 'Fill in the details below to add a new item to the menu.'}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={isEditDialogOpen ? handleUpdateItem : handleCreateItem}>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="name">Item Name *</Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Grilled Chicken Skewers"
                  required
                  disabled={!!(isCreating || isUpdating)}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional description"
                  rows={3}
                  disabled={!!(isCreating || isUpdating)}
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="category">Category</Label>
                  <Select value={category} onValueChange={(v) => { if (v != null) setCategory(v as MenuItem['category']) }} disabled={!!(isCreating || isUpdating)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="APPETIZER">Appetizer</SelectItem>
                      <SelectItem value="MAIN">Main Course</SelectItem>
                      <SelectItem value="DESSERT">Dessert</SelectItem>
                      <SelectItem value="DRINK">Drink</SelectItem>
                      <SelectItem value="SNACK">Snack</SelectItem>
                      <SelectItem value="OTHER">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="is_potluck">Type</Label>
                  <Select value={isPotluck.toString()} onValueChange={(v) => { if (v != null) setIsPotluck(v === 'true') }} disabled={!!(isCreating || isUpdating)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="true">Potluck (attendees bring)</SelectItem>
                      <SelectItem value="false">Provided by organizers</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="quantity">Quantity</Label>
                  <Input
                    id="quantity"
                    type="number"
                    min="1"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    placeholder="e.g., 20"
                    disabled={!!(isCreating || isUpdating)}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="unit">Unit</Label>
                  <Input
                    id="unit"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    placeholder="e.g., pieces, lbs, bottles"
                    disabled={!!(isCreating || isUpdating)}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="estimated_cost">Est. Cost ($)</Label>
                  <Input
                    id="estimated_cost"
                    type="number"
                    min="0"
                    step="0.01"
                    value={estimatedCost}
                    onChange={(e) => setEstimatedCost(e.target.value)}
                    placeholder="0.00"
                    disabled={!!(isCreating || isUpdating)}
                  />
                </div>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="allergens">Allergens</Label>
                <div className="flex flex-wrap gap-2">
                  {allergens.map((allergen) => (
                    <Badge key={allergen} variant="destructive" className="gap-1">
                      {allergen}
                      <Circle className="h-3 w-3 cursor-pointer" onClick={() => removeAllergen(allergen)} />
                    </Badge>
                  ))}
                </div>
                <form onSubmit={addAllergen} className="flex gap-2">
                  <Input
                    value={allergenInput}
                    onChange={(e) => setAllergenInput(e.target.value)}
                    placeholder="Add allergen (e.g., Nuts, Dairy, Gluten)"
                    disabled={!!(isCreating || isUpdating)}
                  />
                  <Button type="submit" size="sm" disabled={!!(isCreating || isUpdating) || !allergenInput.trim()}>
                    Add
                  </Button>
                </form>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="dietary_tags">Dietary Tags</Label>
                <div className="flex flex-wrap gap-2">
                  {dietaryTags.map((tag) => (
                    <Badge key={tag} variant="secondary" className="gap-1">
                      {tag}
                      <Circle className="h-3 w-3 cursor-pointer" onClick={() => removeDietaryTag(tag)} />
                    </Badge>
                  ))}
                </div>
                <form onSubmit={addDietaryTag} className="flex gap-2">
                  <Input
                    value={dietaryTagInput}
                    onChange={(e) => setDietaryTagInput(e.target.value)}
                    placeholder="Add tag (e.g., Vegetarian, Vegan, Gluten-Free, Keto)"
                    disabled={!!(isCreating || isUpdating)}
                  />
                  <Button type="submit" size="sm" disabled={!!(isCreating || isUpdating) || !dietaryTagInput.trim()}>
                    Add
                  </Button>
                </form>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="sort_order">Sort Order</Label>
                <Input
                  id="sort_order"
                  type="number"
                  min="0"
                  value={sortOrder}
                  onChange={(e) => setSortOrder(parseInt(e.target.value) || 0)}
                  disabled={!!(isCreating || isUpdating)}
                />
              </div>
            </div>
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => {
                setIsCreateDialogOpen(false)
                setIsEditDialogOpen(false)
                resetForm()
              }} disabled={!!(isCreating || isUpdating)}>
                Cancel
              </Button>
              <Button type="submit" disabled={!!(isCreating || isUpdating) || !name.trim()} className="gap-2">
                {isCreating || isUpdating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {isEditDialogOpen ? 'Updating...' : 'Creating...'}
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4" />
                    {isEditDialogOpen ? 'Update Item' : 'Add Menu Item'}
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