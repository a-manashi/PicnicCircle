export type UserRole = 'SUPER_ADMIN' | 'PICNIC_ADMIN' | 'MEMBER'
export type FamilyRole = 'HEAD' | 'SPOUSE' | 'CHILD' | 'DEPENDENT'
export type InvitationStatus = 'PENDING' | 'ACCEPTED' | 'EXPIRED' | 'REVOKED'
export type RSVPStatus = 'GOING' | 'NOT_GOING' | 'MAYBE' | 'PENDING'
export type PaymentStatus = 'PENDING' | 'PARTIAL' | 'PAID' | 'OVERDUE' | 'WAIVED'
export type ContributionStatus = 'PLEDGED' | 'RECEIVED' | 'REFUNDED'
export type TransactionType = 'CONTRIBUTION' | 'EXPENSE' | 'REFUND' | 'ADJUSTMENT'
export type ExpenseCategory = 'FOOD' | 'DECORATION' | 'VENUE' | 'TRANSPORT' | 'ACTIVITIES' | 'MISC'
export type PollType = 'SINGLE_CHOICE' | 'MULTI_CHOICE' | 'RANKED' | 'DATE_PICKER'
export type NotificationType = 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR' | 'INVITATION' | 'REMINDER' | 'ANNOUNCEMENT'

export interface Profile {
  id: string
  email: string
  full_name: string
  phone?: string
  avatar_url?: string
  date_of_birth?: string
  emergency_contact_name?: string
  emergency_contact_phone?: string
  dietary_restrictions?: string
  medical_notes?: string
  created_at: string
  updated_at: string
}

export interface UserRoleRow {
  id: string
  user_id: string
  role: UserRole
  assigned_by?: string
  created_at: string
}

export interface Family {
  id: string
  name: string
  created_by: string
  created_at: string
  updated_at: string
}

export interface FamilyMember {
  id: string
  family_id: string
  user_id: string
  role: FamilyRole
  display_order: number
  joined_at: string
}

export interface Invitation {
  id: string
  email: string
  family_id?: string
  invited_by: string
  role: UserRole
  /** SHA-256 hex digest of the raw invitation token. Never store plaintext. */
  token_hash: string
  expires_at: string
  status: InvitationStatus
  accepted_at?: string
  created_at: string
}

export interface Picnic {
  id: string
  name: string
  description?: string
  date: string
  start_time: string
  end_time?: string
  venue_name: string
  venue_address: string
  venue_lat?: number
  venue_lng?: number
  max_attendees?: number
  is_active: boolean
  created_by: string
  created_at: string
  updated_at: string
}

export interface PicnicRsvp {
  id: string
  picnic_id: string
  user_id: string
  status: RSVPStatus
  adults_count: number
  children_count: number
  dietary_notes?: string
  transport_needed: boolean
  created_at: string
  updated_at: string
}

export interface Contribution {
  id: string
  picnic_id: string
  user_id: string
  amount_paise: number
  status: ContributionStatus
  payment_method?: string
  transaction_ref?: string
  pledged_at: string
  received_at?: string
  notes?: string
}

export interface Expense {
  id: string
  picnic_id: string
  category: ExpenseCategory
  description: string
  amount_paise: number
  paid_by: string
  receipt_url?: string
  expense_date: string
  is_reimbursable: boolean
  created_at: string
  updated_at: string
}

export interface FinancialTransaction {
  id: string
  picnic_id: string
  user_id: string
  type: TransactionType
  amount_paise: number
  description?: string
  reference_id?: string
  created_at: string
}

export interface GalleryAlbum {
  id: string
  picnic_id: string
  name: string
  description?: string
  cover_image_url?: string
  is_public: boolean
  created_by: string
  created_at: string
  updated_at: string
}

export interface GalleryImage {
  id: string
  album_id: string
  file_path: string
  file_name: string
  file_size: number
  mime_type: string
  width?: number
  height?: number
  caption?: string
  uploaded_by: string
  created_at: string
}

export interface Memory {
  id: string
  picnic_id: string
  user_id: string
  title: string
  content: string
  memory_date: string
  is_featured: boolean
  created_at: string
  updated_at: string
}

export interface Poll {
  id: string
  picnic_id: string
  question: string
  type: PollType
  options: string[]
  allow_write_in: boolean
  closes_at?: string
  created_by: string
  created_at: string
  updated_at: string
}

export interface PollResponse {
  id: string
  poll_id: string
  user_id: string
  selected_options: string[]
  write_in_text?: string
  created_at: string
}

export interface Notification {
  id: string
  user_id: string
  type: NotificationType
  title: string
  message: string
  reference_type?: string
  reference_id?: string
  is_read: boolean
  read_at?: string
  created_at: string
}

export interface AuditLog {
  id: string
  user_id?: string
  action: string
  resource_type: string
  resource_id?: string
  old_values?: Record<string, unknown>
  new_values?: Record<string, unknown>
  ip_address?: string
  user_agent?: string
  created_at: string
}

// Composite types for joins
export interface FamilyWithMembers extends Family {
  members: (FamilyMember & { profile: Profile })[]
}

export interface PicnicWithDetails extends Picnic {
  rsvps: (PicnicRsvp & { profile: Profile })[]
  contributions: (Contribution & { profile: Profile })[]
  expenses: (Expense & { profile: Profile })[]
  albums: GalleryAlbum[]
}

export interface UserWithRoles extends Profile {
  user_roles: UserRoleRow[]
  family_members: (FamilyMember & { family: Family })[]
}

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: Profile
        Insert: Omit<Profile, 'created_at' | 'updated_at'>
        Update: Partial<Omit<Profile, 'id' | 'created_at' | 'updated_at'>>
      }
      user_roles: {
        Row: UserRoleRow
        Insert: Omit<UserRoleRow, 'id' | 'created_at'>
        Update: Partial<Omit<UserRoleRow, 'id' | 'created_at'>>
      }
      families: {
        Row: Family
        Insert: Omit<Family, 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Omit<Family, 'id' | 'created_at' | 'updated_at'>>
      }
      family_members: {
        Row: FamilyMember
        Insert: Omit<FamilyMember, 'id' | 'joined_at'>
        Update: Partial<Omit<FamilyMember, 'id' | 'joined_at'>>
      }
      invitations: {
        Row: Invitation
        Insert: Omit<Invitation, 'id' | 'created_at'>
        Update: Partial<Omit<Invitation, 'id' | 'created_at'>>
      }
      picnics: {
        Row: Picnic
        Insert: Omit<Picnic, 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Omit<Picnic, 'id' | 'created_at' | 'updated_at'>>
      }
      picnic_rsvps: {
        Row: PicnicRsvp
        Insert: Omit<PicnicRsvp, 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Omit<PicnicRsvp, 'id' | 'created_at' | 'updated_at'>>
      }
      contributions: {
        Row: Contribution
        Insert: Omit<Contribution, 'id' | 'pledged_at'>
        Update: Partial<Omit<Contribution, 'id' | 'pledged_at'>>
      }
      expenses: {
        Row: Expense
        Insert: Omit<Expense, 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Omit<Expense, 'id' | 'created_at' | 'updated_at'>>
      }
      financial_transactions: {
        Row: FinancialTransaction
        Insert: Omit<FinancialTransaction, 'id' | 'created_at'>
        Update: Partial<Omit<FinancialTransaction, 'id' | 'created_at'>>
      }
      gallery_albums: {
        Row: GalleryAlbum
        Insert: Omit<GalleryAlbum, 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Omit<GalleryAlbum, 'id' | 'created_at' | 'updated_at'>>
      }
      gallery_images: {
        Row: GalleryImage
        Insert: Omit<GalleryImage, 'id' | 'created_at'>
        Update: Partial<Omit<GalleryImage, 'id' | 'created_at'>>
      }
      memories: {
        Row: Memory
        Insert: Omit<Memory, 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Omit<Memory, 'id' | 'created_at' | 'updated_at'>>
      }
      polls: {
        Row: Poll
        Insert: Omit<Poll, 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Omit<Poll, 'id' | 'created_at' | 'updated_at'>>
      }
      poll_responses: {
        Row: PollResponse
        Insert: Omit<PollResponse, 'id' | 'created_at'>
        Update: Partial<Omit<PollResponse, 'id' | 'created_at'>>
      }
      notifications: {
        Row: Notification
        Insert: Omit<Notification, 'id' | 'created_at'>
        Update: Partial<Omit<Notification, 'id' | 'created_at'>>
      }
      audit_logs: {
        Row: AuditLog
        Insert: Omit<AuditLog, 'id' | 'created_at'>
        Update: Partial<Omit<AuditLog, 'id' | 'created_at'>>
      }
    }
  }
}