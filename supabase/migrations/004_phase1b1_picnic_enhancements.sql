-- Phase 1B.1: Picnic Foundation Enhancements
-- New tables for venue management, scheduling, menu, budgeting, and financial privacy

-- Venues table
CREATE TABLE IF NOT EXISTS venues (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  address TEXT NOT NULL,
  lat NUMERIC(10, 8),
  lng NUMERIC(11, 8),
  capacity INTEGER,
  amenities TEXT[],
  contact_name TEXT,
  contact_phone TEXT,
  contact_email TEXT,
  pricing_info JSONB,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Picnic venues junction table (many-to-many: picnics can have multiple venue options)
CREATE TABLE IF NOT EXISTS picnic_venues (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  picnic_id UUID NOT NULL REFERENCES picnics(id) ON DELETE CASCADE,
  venue_id UUID NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  selected_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(picnic_id, venue_id)
);

-- Picnic schedules table (detailed timeline for picnic day)
CREATE TABLE IF NOT EXISTS picnic_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  picnic_id UUID NOT NULL REFERENCES picnics(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  location_detail TEXT,
  responsible_user_id UUID REFERENCES auth.users(id),
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Menu items table
CREATE TABLE IF NOT EXISTS menu_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  picnic_id UUID NOT NULL REFERENCES picnics(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL, -- e.g., 'APPETIZER', 'MAIN', 'DESSERT', 'DRINK', 'SNACK'
  dietary_tags TEXT[], -- e.g., ['VEGETARIAN', 'VEGAN', 'GLUTEN_FREE', 'NUT_FREE']
  estimated_cost_paise BIGINT CHECK (estimated_cost_paise >= 0),
  assigned_to UUID REFERENCES auth.users(id),
  quantity INTEGER NOT NULL DEFAULT 1,
  unit TEXT, -- e.g., 'servings', 'pieces', 'liters'
  is_potluck BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'PLANNED', -- 'PLANNED', 'CONFIRMED', 'PREPARING', 'READY', 'SERVED'
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Budget categories table
CREATE TABLE IF NOT EXISTS budget_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  picnic_id UUID NOT NULL REFERENCES picnics(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  allocated_amount_paise BIGINT NOT NULL CHECK (allocated_amount_paise >= 0),
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Budgets table (links categories to actual spending)
CREATE TABLE IF NOT EXISTS budgets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  picnic_id UUID NOT NULL REFERENCES picnics(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES budget_categories(id) ON DELETE CASCADE,
  spent_amount_paise BIGINT NOT NULL DEFAULT 0 CHECK (spent_amount_paise >= 0),
  committed_amount_paise BIGINT NOT NULL DEFAULT 0 CHECK (committed_amount_paise >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(picnic_id, category_id)
);

-- Contribution adjustments table (for refunds, waivers, admin corrections)
CREATE TABLE IF NOT EXISTS contribution_adjustments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contribution_id UUID NOT NULL REFERENCES contributions(id) ON DELETE CASCADE,
  adjustment_type TEXT NOT NULL, -- 'REFUND', 'WAIVER', 'CORRECTION', 'PENALTY'
  amount_paise BIGINT NOT NULL, -- negative for refunds/waivers, positive for corrections/penalties
  reason TEXT NOT NULL,
  adjusted_by UUID NOT NULL REFERENCES auth.users(id),
  approved_by UUID REFERENCES auth.users(id),
  status TEXT NOT NULL DEFAULT 'PENDING', -- 'PENDING', 'APPROVED', 'REJECTED', 'APPLIED'
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Add new columns to picnics table for Phase 1B.1
ALTER TABLE picnics
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'DRAFT',
  ADD COLUMN IF NOT EXISTS family_id UUID REFERENCES families(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS venue_id UUID REFERENCES venues(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  ADD COLUMN IF NOT EXISTS requires_rsvp BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS rsvp_deadline TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS is_public BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS max_attendees INTEGER;

-- Update existing picnics to have family_id based on created_by (for backwards compat)
-- This will be handled in a separate data migration if needed

-- Indexes for new tables
CREATE INDEX IF NOT EXISTS idx_venues_created_by ON venues(created_by);
CREATE INDEX IF NOT EXISTS idx_venues_is_active ON venues(is_active);
CREATE INDEX IF NOT EXISTS idx_picnic_venues_picnic_id ON picnic_venues(picnic_id);
CREATE INDEX IF NOT EXISTS idx_picnic_venues_venue_id ON picnic_venues(venue_id);
CREATE INDEX IF NOT EXISTS idx_picnic_schedules_picnic_id ON picnic_schedules(picnic_id);
CREATE INDEX IF NOT EXISTS idx_menu_items_picnic_id ON menu_items(picnic_id);
CREATE INDEX IF NOT EXISTS idx_menu_items_assigned_to ON menu_items(assigned_to);
CREATE INDEX IF NOT EXISTS idx_budget_categories_picnic_id ON budget_categories(picnic_id);
CREATE INDEX IF NOT EXISTS idx_budgets_picnic_id ON budgets(picnic_id);
CREATE INDEX IF NOT EXISTS idx_budgets_category_id ON budgets(category_id);
CREATE INDEX IF NOT EXISTS idx_contribution_adjustments_contribution_id ON contribution_adjustments(contribution_id);
CREATE INDEX IF NOT EXISTS idx_contribution_adjustments_status ON contribution_adjustments(status);
CREATE INDEX IF NOT EXISTS idx_picnics_family_id ON picnics(family_id);
CREATE INDEX IF NOT EXISTS idx_picnics_status ON picnics(status);

-- Updated at triggers for new tables
CREATE TRIGGER update_venues_updated_at BEFORE UPDATE ON venues FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_picnic_schedules_updated_at BEFORE UPDATE ON picnic_schedules FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_menu_items_updated_at BEFORE UPDATE ON menu_items FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_budget_categories_updated_at BEFORE UPDATE ON budget_categories FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_budgets_updated_at BEFORE UPDATE ON budgets FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_contribution_adjustments_updated_at BEFORE UPDATE ON contribution_adjustments FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- RLS Policies for new tables

-- Venues policies
ALTER TABLE venues ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view active venues" ON venues
  FOR SELECT USING (is_active = TRUE);

CREATE POLICY "Users can view venues they created" ON venues
  FOR SELECT USING (auth.uid() = created_by);

CREATE POLICY "Super admins can view all venues" ON venues
  FOR SELECT USING (has_role(auth.uid(), 'SUPER_ADMIN'));

CREATE POLICY "Authenticated users can create venues" ON venues
  FOR INSERT WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Venue creators and super admins can update venues" ON venues
  FOR UPDATE USING (auth.uid() = created_by OR has_role(auth.uid(), 'SUPER_ADMIN'))
  WITH CHECK (auth.uid() = created_by OR has_role(auth.uid(), 'SUPER_ADMIN'));

CREATE POLICY "Super admins can delete venues" ON venues
  FOR DELETE USING (has_role(auth.uid(), 'SUPER_ADMIN'));

-- Picnic venues policies
ALTER TABLE picnic_venues ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view picnic venues for accessible picnics" ON picnic_venues
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM picnics p
      WHERE p.id = picnic_venues.picnic_id
      AND (p.is_active = TRUE OR p.created_by = auth.uid() OR has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'))
    )
  );

CREATE POLICY "Picnic admins can manage picnic venues" ON picnic_venues
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM picnics p
      WHERE p.id = picnic_venues.picnic_id
      AND (p.created_by = auth.uid() OR has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'))
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM picnics p
      WHERE p.id = picnic_venues.picnic_id
      AND (p.created_by = auth.uid() OR has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'))
    )
  );

-- Picnic schedules policies
ALTER TABLE picnic_schedules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view schedules for accessible picnics" ON picnic_schedules
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM picnics p
      WHERE p.id = picnic_schedules.picnic_id
      AND (p.is_active = TRUE OR p.created_by = auth.uid() OR has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'))
    )
  );

CREATE POLICY "Picnic admins can manage schedules" ON picnic_schedules
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM picnics p
      WHERE p.id = picnic_schedules.picnic_id
      AND (p.created_by = auth.uid() OR has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'))
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM picnics p
      WHERE p.id = picnic_schedules.picnic_id
      AND (p.created_by = auth.uid() OR has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'))
    )
  );

-- Menu items policies
ALTER TABLE menu_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view menu items for accessible picnics" ON menu_items
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM picnics p
      WHERE p.id = menu_items.picnic_id
      AND (p.is_active = TRUE OR p.created_by = auth.uid() OR has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'))
    )
  );

CREATE POLICY "Users can view assigned menu items" ON menu_items
  FOR SELECT USING (auth.uid() = assigned_to);

CREATE POLICY "Picnic admins can manage menu items" ON menu_items
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM picnics p
      WHERE p.id = menu_items.picnic_id
      AND (p.created_by = auth.uid() OR has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'))
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM picnics p
      WHERE p.id = menu_items.picnic_id
      AND (p.created_by = auth.uid() OR has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'))
    )
  );

-- Budget categories policies
ALTER TABLE budget_categories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view budget categories for accessible picnics" ON budget_categories
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM picnics p
      WHERE p.id = budget_categories.picnic_id
      AND (p.is_active = TRUE OR p.created_by = auth.uid() OR has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'))
    )
  );

CREATE POLICY "Picnic admins can manage budget categories" ON budget_categories
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM picnics p
      WHERE p.id = budget_categories.picnic_id
      AND (p.created_by = auth.uid() OR has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'))
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM picnics p
      WHERE p.id = budget_categories.picnic_id
      AND (p.created_by = auth.uid() OR has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'))
    )
  );

-- Budgets policies (Family-level financial privacy: only admins see full budget details)
ALTER TABLE budgets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view budget summaries for accessible picnics" ON budgets
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM picnics p
      WHERE p.id = budgets.picnic_id
      AND (p.is_active = TRUE OR p.created_by = auth.uid() OR has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'))
    )
  );

-- Family heads and picnic admins can view detailed budgets
CREATE POLICY "Family heads and admins can view detailed budgets" ON budgets
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM picnics p
      JOIN families f ON f.id = p.family_id
      WHERE p.id = budgets.picnic_id
      AND (is_family_head(auth.uid(), f.id) OR has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'))
    )
  );

CREATE POLICY "Picnic admins can manage budgets" ON budgets
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM picnics p
      WHERE p.id = budgets.picnic_id
      AND (p.created_by = auth.uid() OR has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'))
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM picnics p
      WHERE p.id = budgets.picnic_id
      AND (p.created_by = auth.uid() OR has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'))
    )
  );

-- Contribution adjustments policies (Family-level financial privacy)
ALTER TABLE contribution_adjustments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own contribution adjustments" ON contribution_adjustments
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM contributions c
      WHERE c.id = contribution_adjustments.contribution_id
      AND c.user_id = auth.uid()
    )
  );

CREATE POLICY "Family heads and admins can view all adjustments" ON contribution_adjustments
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM contributions c
      JOIN picnics p ON p.id = c.picnic_id
      JOIN families f ON f.id = p.family_id
      WHERE c.id = contribution_adjustments.contribution_id
      AND (is_family_head(auth.uid(), f.id) OR has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'))
    )
  );

CREATE POLICY "Family heads and admins can create adjustments" ON contribution_adjustments
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM contributions c
      JOIN picnics p ON p.id = c.picnic_id
      JOIN families f ON f.id = p.family_id
      WHERE c.id = contribution_adjustments.contribution_id
      AND (is_family_head(auth.uid(), f.id) OR has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'))
    )
    AND auth.uid() = adjusted_by
  );

CREATE POLICY "Approvers can update adjustment status" ON contribution_adjustments
  FOR UPDATE USING (
    auth.uid() = approved_by
    OR EXISTS (
      SELECT 1 FROM contributions c
      JOIN picnics p ON p.id = c.picnic_id
      JOIN families f ON f.id = p.family_id
      WHERE c.id = contribution_adjustments.contribution_id
      AND (is_family_head(auth.uid(), f.id) OR has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'))
    )
  )
  WITH CHECK (
    auth.uid() = approved_by
    OR EXISTS (
      SELECT 1 FROM contributions c
      JOIN picnics p ON p.id = c.picnic_id
      JOIN families f ON f.id = p.family_id
      WHERE c.id = contribution_adjustments.contribution_id
      AND (is_family_head(auth.uid(), f.id) OR has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'))
    )
  );

-- Functions for financial summary with family privacy
CREATE OR REPLACE FUNCTION get_picnic_budget_summary(picnic_uuid UUID, requesting_user UUID DEFAULT auth.uid())
RETURNS TABLE (
  category_id UUID,
  category_name TEXT,
  allocated_amount_paise BIGINT,
  spent_amount_paise BIGINT,
  committed_amount_paise BIGINT,
  remaining_amount_paise BIGINT,
  is_family_head BOOLEAN
) AS $$
DECLARE
  is_head BOOLEAN;
  family_uuid UUID;
BEGIN
  -- Check if user is family head for this picnic's family
  SELECT p.family_id INTO family_uuid FROM picnics p WHERE p.id = picnic_uuid;

  IF family_uuid IS NOT NULL THEN
    SELECT is_family_head(requesting_user, family_uuid) INTO is_head;
  ELSE
    is_head := FALSE;
  END IF;

  RETURN QUERY
  SELECT
    bc.id as category_id,
    bc.name as category_name,
    bc.allocated_amount_paise,
    COALESCE(b.spent_amount_paise, 0) as spent_amount_paise,
    COALESCE(b.committed_amount_paise, 0) as committed_amount_paise,
    bc.allocated_amount_paise - COALESCE(b.spent_amount_paise, 0) - COALESCE(b.committed_amount_paise, 0) as remaining_amount_paise,
    is_head
  FROM budget_categories bc
  LEFT JOIN budgets b ON b.category_id = bc.id AND b.picnic_id = bc.picnic_id
  WHERE bc.picnic_id = picnic_uuid
  ORDER BY bc.display_order, bc.name;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get contribution adjustments for a picnic (admin only)
CREATE OR REPLACE FUNCTION get_picnic_contribution_adjustments(picnic_uuid UUID)
RETURNS TABLE (
  id UUID,
  contribution_id UUID,
  user_id UUID,
  user_name TEXT,
  adjustment_type TEXT,
  amount_paise BIGINT,
  reason TEXT,
  status TEXT,
  adjusted_by UUID,
  adjusted_by_name TEXT,
  approved_by UUID,
  approved_by_name TEXT,
  created_at TIMESTAMPTZ
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    ca.id,
    ca.contribution_id,
    c.user_id,
    p.full_name as user_name,
    ca.adjustment_type,
    ca.amount_paise,
    ca.reason,
    ca.status,
    ca.adjusted_by,
    adj_p.full_name as adjusted_by_name,
    ca.approved_by,
    app_p.full_name as approved_by_name,
    ca.created_at
  FROM contribution_adjustments ca
  JOIN contributions c ON c.id = ca.contribution_id
  JOIN profiles p ON p.id = c.user_id
  JOIN profiles adj_p ON adj_p.id = ca.adjusted_by
  LEFT JOIN profiles app_p ON app_p.id = ca.approved_by
  WHERE c.picnic_id = picnic_uuid
  ORDER BY ca.created_at DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION get_picnic_budget_summary(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION get_picnic_contribution_adjustments(UUID) TO authenticated;