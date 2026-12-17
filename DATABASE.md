# Picnic Circle - Database Design Documentation

## Overview
PostgreSQL database schema for Picnic Circle application. Uses UUID primary keys, proper foreign keys, indexes, and Row Level Security (RLS) policies.

## Entity Relationship Diagram

```
profiles ──────────────────┬────────────────── families ────────────────── family_members
    │                      │                         │
    │                      │                         │
    ▼                      ▼                         ▼
user_roles            invitations              picnic_registrations
    │                      │                         │
    │                      │                         ▼
    ▼                      ▼                   picnics ◄────────── picnic_venues
                                                               │
                          ┌────────────────────────────────────┼────────────────────────────────────┐
                          ▼                                    ▼                                    ▼
                    picnic_menus                         picnic_schedules                    budgets ◄── budget_categories
                          │                                    │                                    │
                          │                                    │                                    ▼
                          │                                    │                            expenses
                          │                                    │                                    │
                          │                                    │                                    ▼
                          │                                    │                            contributions ◄── contribution_adjustments
                          │                                    │
                          ▼                                    ▼
                        albums ────────────────────────── photos
                          │
                          ▼
                       experiences ◄── comments ◄── reactions
                          │
                          ▼
                        polls ◄── poll_options ◄── poll_votes
                          │
                          ▼
                       announcements
                          │
                          ▼
                       notifications
                          │
                          ▼
                    reminder_preferences ── reminder_delivery_logs
                          │
                          ▼
                       audit_logs
```

## Table Definitions

### Core Tables

#### `profiles`
Extends Supabase auth.users with application-specific profile data.

```sql
CREATE TABLE profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    phone TEXT,
    profession TEXT,
    bio TEXT,
    avatar_url TEXT,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'pending')),
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

**Indexes:**
- `idx_profiles_status` ON (status)
- `idx_profiles_full_name` ON (full_name)

#### `user_roles`
Role assignments for authorization.

```sql
CREATE TABLE user_roles (
    user_id UUID PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('super_admin', 'picnic_admin', 'member')),
    assigned_by UUID REFERENCES profiles(id),
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

**Indexes:**
- `idx_user_roles_role` ON (role)

#### `families`
Family units within the community.

```sql
CREATE TABLE families (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    family_name TEXT NOT NULL,
    primary_member_id UUID NOT NULL REFERENCES profiles(id),
    anniversary_date DATE, -- Month/day only, year optional
    anniversary_visibility TEXT NOT NULL DEFAULT 'group' CHECK (anniversary_visibility IN ('private', 'group', 'public')),
    reminder_opt_in BOOLEAN NOT NULL DEFAULT true,
    created_by UUID REFERENCES profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

**Indexes:**
- `idx_families_primary_member` ON (primary_member_id)
- `idx_families_anniversary` ON (anniversary_date) WHERE anniversary_date IS NOT NULL

#### `family_members`
Individual family members (spouse, children, etc.).

```sql
CREATE TABLE family_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    family_id UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
    profile_id UUID REFERENCES profiles(id) ON DELETE SET NULL, -- Linked if member has account
    full_name TEXT NOT NULL,
    relationship TEXT NOT NULL CHECK (relationship IN ('spouse', 'child', 'parent', 'sibling', 'other')),
    birth_date DATE, -- Month/day only for children, full date optional for adults
    birth_visibility TEXT NOT NULL DEFAULT 'group' CHECK (birth_visibility IN ('private', 'group', 'public')),
    reminder_opt_in BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

**Indexes:**
- `idx_family_members_family` ON (family_id)
- `idx_family_members_profile` ON (profile_id) WHERE profile_id IS NOT NULL
- `idx_family_members_birth_date` ON (birth_date) WHERE birth_date IS NOT NULL

#### `invitations`
Invitation-only onboarding system.

```sql
CREATE TABLE invitations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT NOT NULL,
    token TEXT NOT NULL UNIQUE,
    role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('super_admin', 'picnic_admin', 'member')),
    invited_by UUID NOT NULL REFERENCES profiles(id),
    family_id UUID REFERENCES families(id) ON DELETE SET NULL, -- Pre-assign to family
    expires_at TIMESTAMPTZ NOT NULL,
    accepted_at TIMESTAMPTZ,
    accepted_by UUID REFERENCES profiles(id),
    revoked_at TIMESTAMPTZ,
    revoked_by UUID REFERENCES profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

**Indexes:**
- `idx_invitations_email` ON (email)
- `idx_invitations_token` ON (token)
- `idx_invitations_status` ON (expires_at, accepted_at, revoked_at)

### Picnic Management Tables

#### `picnics`
Annual picnic events.

```sql
CREATE TABLE picnics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    description TEXT,
    picnic_year INT NOT NULL,
    event_date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    status TEXT NOT NULL DEFAULT 'planning' CHECK (status IN ('planning', 'registration_open', 'confirmed', 'completed', 'archived', 'cancelled')),
    venue_id UUID REFERENCES picnic_venues(id) ON DELETE SET NULL,
    estimated_budget NUMERIC(12,2) NOT NULL DEFAULT 0, -- Stored in rupees with 2 decimals
    registration_opens_at TIMESTAMPTZ,
    registration_closes_at TIMESTAMPTZ,
    important_instructions TEXT,
    created_by UUID REFERENCES profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (picnic_year)
);
```

**Indexes:**
- `idx_picnics_year` ON (picnic_year)
- `idx_picnics_status` ON (status)
- `idx_picnics_date` ON (event_date)

#### `picnic_venues`
Venue details for picnics.

```sql
CREATE TABLE picnic_venues (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    address TEXT NOT NULL,
    location_link TEXT, -- Google Maps URL
    latitude NUMERIC(10, 7),
    longitude NUMERIC(10, 7),
    facilities TEXT[],
    capacity INT,
    estimated_rental_cost NUMERIC(12,2),
    contact_name TEXT,
    contact_phone TEXT,
    contact_email TEXT,
    notes TEXT,
    created_by UUID REFERENCES profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

#### `picnic_registrations`
Family attendance registrations.

```sql
CREATE TABLE picnic_registrations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    picnic_id UUID NOT NULL REFERENCES picnics(id) ON DELETE CASCADE,
    family_id UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
    adults_count INT NOT NULL DEFAULT 0,
    children_count INT NOT NULL DEFAULT 0,
    registered_by UUID REFERENCES profiles(id),
    registered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    attendance_confirmed BOOLEAN NOT NULL DEFAULT false,
    attended BOOLEAN,
    notes TEXT,
    UNIQUE (picnic_id, family_id)
);
```

**Indexes:**
- `idx_registrations_picnic` ON (picnic_id)
- `idx_registrations_family` ON (family_id)

#### `picnic_menus`
Food menu items organized by meal type.

```sql
CREATE TABLE picnic_menus (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    picnic_id UUID NOT NULL REFERENCES picnics(id) ON DELETE CASCADE,
    meal_type TEXT NOT NULL CHECK (meal_type IN ('breakfast', 'lunch', 'evening_snacks', 'dinner', 'drinks', 'desserts')),
    item_name TEXT NOT NULL,
    description TEXT,
    is_vegetarian BOOLEAN NOT NULL DEFAULT true,
    quantity_info TEXT, -- e.g., "50 servings", "2 kg"
    estimated_cost NUMERIC(12,2),
    confirmed BOOLEAN NOT NULL DEFAULT false,
    display_order INT NOT NULL DEFAULT 0,
    created_by UUID REFERENCES profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

**Indexes:**
- `idx_menus_picnic` ON (picnic_id, meal_type, display_order)

#### `picnic_schedules`
Event timetable/schedule.

```sql
CREATE TABLE picnic_schedules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    picnic_id UUID NOT NULL REFERENCES picnics(id) ON DELETE CASCADE,
    activity_name TEXT NOT NULL,
    description TEXT,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    location TEXT, -- Specific area within venue
    responsible_person UUID REFERENCES profiles(id),
    display_order INT NOT NULL DEFAULT 0,
    created_by UUID REFERENCES profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

**Indexes:**
- `idx_schedules_picnic` ON (picnic_id, start_time, display_order)

### Financial Tables

#### `budget_categories`
Configurable expense categories.

```sql
CREATE TABLE budget_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE,
    description TEXT,
    display_order INT NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

**Default Categories:** Venue, Food, Transportation, Decoration, Entertainment, Games, Miscellaneous

#### `budgets`
Budget allocations per picnic per category.

```sql
CREATE TABLE budgets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    picnic_id UUID NOT NULL REFERENCES picnics(id) ON DELETE CASCADE,
    category_id UUID NOT NULL REFERENCES budget_categories(id),
    allocated_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
    notes TEXT,
    created_by UUID REFERENCES profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (picnic_id, category_id)
);
```

#### `expenses`
Actual expense records.

```sql
CREATE TABLE expenses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    picnic_id UUID NOT NULL REFERENCES picnics(id) ON DELETE CASCADE,
    category_id UUID NOT NULL REFERENCES budget_categories(id),
    description TEXT NOT NULL,
    amount NUMERIC(12,2) NOT NULL, -- Positive value in rupees
    expense_date DATE NOT NULL,
    paid_by UUID REFERENCES profiles(id),
    vendor TEXT,
    receipt_url TEXT, -- Supabase Storage signed URL
    recorded_by UUID NOT NULL REFERENCES profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

**Indexes:**
- `idx_expenses_picnic` ON (picnic_id)
- `idx_expenses_category` ON (category_id)
- `idx_expenses_date` ON (expense_date)

#### `contributions`
Member contribution records (manual entry by admins).

```sql
CREATE TABLE contributions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    picnic_id UUID NOT NULL REFERENCES picnics(id) ON DELETE CASCADE,
    member_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    family_id UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
    amount NUMERIC(12,2) NOT NULL, -- Positive value in rupees
    payment_date DATE NOT NULL,
    payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'upi', 'bank_transfer', 'other')),
    reference_number TEXT,
    recorded_by UUID NOT NULL REFERENCES profiles(id),
    notes TEXT,
    status TEXT NOT NULL DEFAULT 'recorded' CHECK (status IN ('recorded', 'reversed', 'corrected')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

**Indexes:**
- `idx_contributions_picnic` ON (picnic_id)
- `idx_contributions_member` ON (member_id)
- `idx_contributions_family` ON (family_id)
- `idx_contributions_date` ON (payment_date)

#### `contribution_adjustments`
Audit trail for contribution corrections/reversals.

```sql
CREATE TABLE contribution_adjustments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    contribution_id UUID NOT NULL REFERENCES contributions(id) ON DELETE CASCADE,
    adjustment_type TEXT NOT NULL CHECK (adjustment_type IN ('reversal', 'correction')),
    original_amount NUMERIC(12,2) NOT NULL,
    adjusted_amount NUMERIC(12,2) NOT NULL,
    reason TEXT NOT NULL,
    adjusted_by UUID NOT NULL REFERENCES profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

### Gallery & Memories Tables

#### `albums`
Photo albums per picnic.

```sql
CREATE TABLE albums (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    picnic_id UUID NOT NULL REFERENCES picnics(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT,
    cover_photo_id UUID, -- Set after photo upload
    is_official BOOLEAN NOT NULL DEFAULT false, -- Admin vs member uploads
    created_by UUID REFERENCES profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

**Indexes:**
- `idx_albums_picnic` ON (picnic_id)

#### `photos`
Individual photographs.

```sql
CREATE TABLE photos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    album_id UUID NOT NULL REFERENCES albums(id) ON DELETE CASCADE,
    storage_path TEXT NOT NULL, -- Path in Supabase Storage
    thumbnail_path TEXT, -- Generated thumbnail path
    caption TEXT,
    uploaded_by UUID NOT NULL REFERENCES profiles(id),
    photographer_name TEXT, -- May differ from uploader
    taken_at TIMESTAMPTZ,
    file_size INT,
    mime_type TEXT,
    width INT,
    height INT,
    is_hidden BOOLEAN NOT NULL DEFAULT false, -- Admin moderation
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

**Indexes:**
- `idx_photos_album` ON (album_id)
- `idx_photos_uploader` ON (uploaded_by)

#### `experiences`
Member-written picnic memories.

```sql
CREATE TABLE experiences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    picnic_id UUID NOT NULL REFERENCES picnics(id) ON DELETE CASCADE,
    author_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    story TEXT NOT NULL,
    photo_ids UUID[], -- References to photos table
    visibility TEXT NOT NULL DEFAULT 'group' CHECK (visibility IN ('private', 'group', 'public')),
    status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'hidden')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

**Indexes:**
- `idx_experiences_picnic` ON (picnic_id)
- `idx_experiences_author` ON (author_id)
- `idx_experiences_status` ON (status)

#### `comments`
Comments on experiences and photos.

```sql
CREATE TABLE comments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    experience_id UUID REFERENCES experiences(id) ON DELETE CASCADE,
    photo_id UUID REFERENCES photos(id) ON DELETE CASCADE,
    author_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    parent_comment_id UUID REFERENCES comments(id) ON DELETE CASCADE, -- For replies
    is_hidden BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK ((experience_id IS NOT NULL) != (photo_id IS NOT NULL)) -- XOR: exactly one
);
```

**Indexes:**
- `idx_comments_experience` ON (experience_id)
- `idx_comments_photo` ON (photo_id)
- `idx_comments_author` ON (author_id)

#### `reactions`
Reactions (likes, hearts, etc.) on content.

```sql
CREATE TABLE reactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    experience_id UUID REFERENCES experiences(id) ON DELETE CASCADE,
    photo_id UUID REFERENCES photos(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    reaction_type TEXT NOT NULL CHECK (reaction_type IN ('like', 'love', 'laugh', 'wow', 'sad', 'angry')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK ((experience_id IS NOT NULL) != (photo_id IS NOT NULL)),
    UNIQUE (experience_id, photo_id, user_id, reaction_type)
);
```

**Indexes:**
- `idx_reactions_experience` ON (experience_id)
- `idx_reactions_photo` ON (photo_id)
- `idx_reactions_user` ON (user_id)

### Polls & Voting Tables

#### `polls`
Voting polls (venue voting, food polls, activity polls).

```sql
CREATE TABLE polls (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    picnic_id UUID REFERENCES picnics(id) ON DELETE CASCADE, -- NULL for general polls
    title TEXT NOT NULL,
    description TEXT,
    poll_type TEXT NOT NULL CHECK (poll_type IN ('venue_voting', 'food_preference', 'activity_preference', 'general')),
    allows_multiple BOOLEAN NOT NULL DEFAULT false,
    is_anonymous BOOLEAN NOT NULL DEFAULT false,
    results_visibility TEXT NOT NULL DEFAULT 'after_close' CHECK (results_visibility IN ('always', 'after_vote', 'after_close', 'admin_only')),
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'open', 'closed', 'cancelled')),
    opens_at TIMESTAMPTZ NOT NULL,
    closes_at TIMESTAMPTZ NOT NULL,
    created_by UUID REFERENCES profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

**Indexes:**
- `idx_polls_picnic` ON (picnic_id)
- `idx_polls_status` ON (status)
- `idx_polls_dates` ON (opens_at, closes_at)

#### `poll_options`
Options for each poll.

```sql
CREATE TABLE poll_options (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    poll_id UUID NOT NULL REFERENCES polls(id) ON DELETE CASCADE,
    option_text TEXT NOT NULL,
    description TEXT,
    image_url TEXT, -- Optional image for option
    display_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

**Indexes:**
- `idx_poll_options_poll` ON (poll_id, display_order)

#### `poll_votes`
Individual votes with database-level uniqueness.

```sql
CREATE TABLE poll_votes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    poll_id UUID NOT NULL REFERENCES polls(id) ON DELETE CASCADE,
    option_id UUID NOT NULL REFERENCES poll_options(id) ON DELETE CASCADE,
    voter_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    voted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (poll_id, voter_id, option_id) -- Prevents duplicate votes per option
);
```

**Indexes:**
- `idx_poll_votes_poll` ON (poll_id)
- `idx_poll_votes_voter` ON (voter_id)

### Notifications & Reminders Tables

#### `announcements`
Admin announcements.

```sql
CREATE TABLE announcements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    picnic_id UUID REFERENCES picnics(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    image_url TEXT,
    priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
    visibility TEXT NOT NULL DEFAULT 'all' CHECK (visibility IN ('all', 'admins', 'registered_families')),
    published_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ,
    created_by UUID REFERENCES profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

**Indexes:**
- `idx_announcements_published` ON (published_at) WHERE published_at IS NOT NULL
- `idx_announcements_picnic` ON (picnic_id)

#### `notifications`
In-app notification center.

```sql
CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK (type IN (
        'new_picnic', 'registration_reminder', 'contribution_reminder',
        'new_announcement', 'new_album', 'new_poll', 'poll_deadline',
        'birthday', 'anniversary', 'schedule_change', 'general'
    )),
    title TEXT NOT NULL,
    message TEXT,
    related_id UUID, -- Polymorphic reference
    related_type TEXT, -- 'picnic', 'album', 'poll', 'announcement', etc.
    is_read BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

**Indexes:**
- `idx_notifications_user` ON (user_id, is_read, created_at DESC)
- `idx_notifications_type` ON (type)

#### `reminder_preferences`
User preferences for birthday/anniversary reminders.

```sql
CREATE TABLE reminder_preferences (
    user_id UUID PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
    birthday_reminder BOOLEAN NOT NULL DEFAULT true,
    anniversary_reminder BOOLEAN NOT NULL DEFAULT true,
    reminder_days_before INT[] NOT NULL DEFAULT ARRAY[7, 1, 0], -- 7 days, 1 day, day of
    email_notifications BOOLEAN NOT NULL DEFAULT false,
    in_app_notifications BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

#### `reminder_delivery_logs`
Prevent duplicate notifications.

```sql
CREATE TABLE reminder_delivery_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    family_member_id UUID REFERENCES family_members(id) ON DELETE CASCADE,
    reminder_type TEXT NOT NULL CHECK (reminder_type IN ('birthday', 'anniversary')),
    reminder_date DATE NOT NULL, -- The actual date of the event
    delivery_date DATE NOT NULL, -- When notification was sent
    days_before INT NOT NULL, -- Which reminder (7, 1, 0)
    channel TEXT NOT NULL CHECK (channel IN ('in_app', 'email')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, family_member_id, reminder_type, reminder_date, days_before, channel)
);
```

**Indexes:**
- `idx_reminder_logs_lookup` ON (user_id, reminder_date, reminder_type, days_before, channel)

### Audit & System Tables

#### `audit_logs`
Comprehensive audit trail for financial and administrative actions.

```sql
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
    action TEXT NOT NULL, -- e.g., 'contribution.recorded', 'expense.created', 'member.invited'
    entity_type TEXT NOT NULL, -- 'contribution', 'expense', 'member', 'picnic', etc.
    entity_id UUID,
    old_values JSONB,
    new_values JSONB,
    metadata JSONB, -- IP, user agent, etc.
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

**Indexes:**
- `idx_audit_actor` ON (actor_id, created_at DESC)
- `idx_audit_entity` ON (entity_type, entity_id)
- `idx_audit_action` ON (action)
- `idx_audit_created` ON (created_at DESC)

## Database Functions & Triggers

### Updated At Trigger
```sql
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';
```

Apply to all tables with `updated_at` column.

### Financial Calculation Functions
```sql
-- Get total contributions for a picnic
CREATE OR REPLACE FUNCTION get_picnic_total_contributions(p_picnic_id UUID)
RETURNS NUMERIC(12,2) AS $$
DECLARE
    v_total NUMERIC(12,2);
BEGIN
    SELECT COALESCE(SUM(amount), 0) INTO v_total
    FROM contributions
    WHERE picnic_id = p_picnic_id AND status = 'recorded';
    RETURN v_total;
END;
$$ LANGUAGE plpgsql;

-- Get total expenses for a picnic
CREATE OR REPLACE FUNCTION get_picnic_total_expenses(p_picnic_id UUID)
RETURNS NUMERIC(12,2) AS $$
DECLARE
    v_total NUMERIC(12,2);
BEGIN
    SELECT COALESCE(SUM(amount), 0) INTO v_total
    FROM expenses
    WHERE picnic_id = p_picnic_id;
    RETURN v_total;
END;
$$ LANGUAGE plpgsql;

-- Get member contribution for a picnic
CREATE OR REPLACE FUNCTION get_member_contribution(p_picnic_id UUID, p_member_id UUID)
RETURNS NUMERIC(12,2) AS $$
DECLARE
    v_total NUMERIC(12,2);
BEGIN
    SELECT COALESCE(SUM(amount), 0) INTO v_total
    FROM contributions
    WHERE picnic_id = p_picnic_id AND member_id = p_member_id AND status = 'recorded';
    RETURN v_total;
END;
$$ LANGUAGE plpgsql;
```

### Reminder Processing Function
```sql
CREATE OR REPLACE FUNCTION process_reminders()
RETURNS VOID AS $$
DECLARE
    v_reminder RECORD;
    v_prefs RECORD;
    v_days_before INT;
BEGIN
    -- Process birthday reminders
    FOR v_reminder IN
        SELECT fm.id as family_member_id, fm.family_id, fm.full_name, fm.birth_date,
               p.id as user_id, p.full_name as member_name
        FROM family_members fm
        JOIN profiles p ON fm.profile_id = p.id
        WHERE fm.birth_date IS NOT NULL
          AND fm.birth_visibility != 'private'
          AND fm.reminder_opt_in = true
    LOOP
        SELECT * INTO v_prefs FROM reminder_preferences WHERE user_id = v_reminder.user_id;
        IF v_prefs.birthday_reminder AND v_prefs.in_app_notifications THEN
            FOREACH v_days_before IN ARRAY v_prefs.reminder_days_before LOOP
                -- Check if reminder should be sent today
                -- Insert notification if not already sent (checked via reminder_delivery_logs)
            END LOOP;
        END IF;
    END LOOP;
    
    -- Similar for anniversaries...
END;
$$ LANGUAGE plpgsql;
```

## Row Level Security Policies

### Profiles
```sql
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- Users can view their own profile
CREATE POLICY "Users can view own profile" ON profiles
    FOR SELECT USING (auth.uid() = id);

-- Users can update their own profile
CREATE POLICY "Users can update own profile" ON profiles
    FOR UPDATE USING (auth.uid() = id);

-- Admins can view all profiles
CREATE POLICY "Admins can view all profiles" ON profiles
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role IN ('super_admin', 'picnic_admin'))
    );

-- Super admins can manage all profiles
CREATE POLICY "Super admins can manage profiles" ON profiles
    FOR ALL USING (
        EXISTS (SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role = 'super_admin')
    );
```

### Families
```sql
ALTER TABLE families ENABLE ROW LEVEL SECURITY;

-- Primary member can manage their family
CREATE POLICY "Primary member can manage family" ON families
    FOR ALL USING (primary_member_id = auth.uid());

-- Family members (linked profiles) can view
CREATE POLICY "Family members can view family" ON families
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM family_members 
            WHERE family_id = families.id AND profile_id = auth.uid()
        )
    );

-- Admins can view all families
CREATE POLICY "Admins can view all families" ON families
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role IN ('super_admin', 'picnic_admin'))
    );
```

### Financial Tables (Contributions, Expenses, Budgets)
```sql
-- Only admins can insert/update/delete
-- Members can only view their own contributions
-- Admins can view all

ALTER TABLE contributions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members view own contributions" ON contributions
    FOR SELECT USING (member_id = auth.uid());

CREATE POLICY "Admins manage contributions" ON contributions
    FOR ALL USING (
        EXISTS (SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role IN ('super_admin', 'picnic_admin'))
    );

-- Similar for expenses, budgets
```

### Polls & Votes
```sql
ALTER TABLE polls ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users view open polls" ON polls
    FOR SELECT USING (
        status = 'open' AND opens_at <= NOW() AND closes_at >= NOW()
        AND auth.uid() IS NOT NULL
    );

CREATE POLICY "Admins manage polls" ON polls
    FOR ALL USING (
        EXISTS (SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role IN ('super_admin', 'picnic_admin'))
    );

ALTER TABLE poll_votes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can insert own vote" ON poll_votes
    FOR INSERT WITH CHECK (voter_id = auth.uid());

CREATE POLICY "Users can view own votes" ON poll_votes
    FOR SELECT USING (voter_id = auth.uid());

CREATE POLICY "Admins view all votes" ON poll_votes
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role IN ('super_admin', 'picnic_admin'))
    );
```

## Migration Strategy

### Naming Convention
`YYYYMMDD_HHMMSS_description.sql`

Example: `20261215_143000_create_core_tables.sql`

### Migration Order
1. Core tables (profiles, user_roles, families, family_members, invitations)
2. Picnic tables (picnics, venues, registrations, menus, schedules)
3. Financial tables (budget_categories, budgets, expenses, contributions, contribution_adjustments)
4. Gallery tables (albums, photos)
5. Memories tables (experiences, comments, reactions)
6. Poll tables (polls, poll_options, poll_votes)
7. Notification tables (announcements, notifications, reminder_preferences, reminder_delivery_logs)
8. Audit table (audit_logs)
9. Functions and triggers
10. RLS policies
11. Seed data (development only)

## Seed Data (Development)

### Default Budget Categories
```sql
INSERT INTO budget_categories (name, description, display_order) VALUES
('Venue', 'Venue rental and related costs', 1),
('Food', 'All food and catering expenses', 2),
('Transportation', 'Transport arrangements', 3),
('Decoration', 'Venue decoration', 4),
('Entertainment', 'Entertainment and performances', 5),
('Games', 'Games and activities supplies', 6),
('Miscellaneous', 'Other expenses', 7);
```

### Default Super Admin Bootstrap
Handled via secure server-side script, not in migrations.

## Performance Considerations

### Key Indexes for Common Queries
- Picnic lookups by year/status/date
- Family lookups by primary member
- Contribution lookups by picnic + member
- Expense lookups by picnic + category
- Notification lookups by user + read status + date
- Reminder delivery log lookups (unique constraint prevents duplicates)

### Query Patterns
- Use `EXPLAIN ANALYZE` for slow queries
- Consider materialized views for complex financial reports
- Partition audit_logs by month if volume grows

## Backup & Recovery
- Supabase automatic daily backups
- Point-in-time recovery (PITR) enabled
- Test restore procedures quarterly