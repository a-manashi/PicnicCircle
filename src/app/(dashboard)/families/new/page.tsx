'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { createFamily } from '@/modules/families/actions'
import { toast } from 'sonner'

export default function NewFamilyPage() {
  const router = useRouter()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)
    const result = await createFamily({ name, description: description || undefined })
    setIsSubmitting(false)
    if (result.error) {
      toast.error(result.error.form[0])
      return
    }
    toast.success('Family created successfully')
    router.push(`/dashboard/families/${result.family?.id}`)
    router.refresh()
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <Link
        href="/dashboard/families"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Families
      </Link>

      <div>
        <h1 className="text-3xl font-bold tracking-tight">Create New Family</h1>
        <p className="text-muted-foreground">Set up a new family circle for organizing picnics together.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Family Details</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="name">Family Name *</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Smith Family Picnic Circle"
                required
                disabled={isSubmitting}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description (optional)</Label>
              <Textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Add a description for your family circle..."
                rows={4}
                disabled={isSubmitting}
              />
            </div>
            <div className="flex justify-end gap-4 pt-4 border-t">
              <Link href="/dashboard/families">
                <Button type="button" variant="outline" disabled={isSubmitting}>
                  Cancel
                </Button>
              </Link>
              <Button type="submit" disabled={isSubmitting || !name.trim()} className="gap-2">
                <Plus className="h-4 w-4" />
                {isSubmitting ? 'Creating...' : 'Create Family'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}