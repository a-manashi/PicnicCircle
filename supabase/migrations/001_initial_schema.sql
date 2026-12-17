-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Custom types
CREATE TYPE user_role AS ENUM ('SUPER_ADMIN', 'PICNIC_ADMIN', 'MEMBER');
CREATE TYPE family_role AS ENUM ('HEAD', 'SPOUSE', 'CHILD', 'DEPENDENT');
CREATE TYPE invitation_status AS ENUM ('PENDING', 'ACCEPTED', 'EXPIRED', 'REVOKED');
CREATE TYPE rsvp_status AS ENUM ('GOING', 'NOT_GOING', 'MAYBE', 'PENDING');
CREATE TYPE payment_status AS ENUM ('PENDING', 'PARTIAL', 'PAID', 'OVERDUE', 'WAIVED');
CREATE TYPE contribution_status AS ENUM ('PLEDGED', 'RECEIVED', 'REFUNDED');
CREATE TYPE transaction_type AS ENUM ('CONTRIBUTION', 'EXPENSE', 'REFUND', 'ADJUSTMENT');
CREATE TYPE expense_category AS ENUM ('FOOD', 'DECORATION', 'VENUE', 'TRANSPORT', 'ACTIVITIES', 'MISC');
CREATE TYPE poll_type AS ENUM ('SINGLE_CHOICE', 'MULTI_CHOICE', 'RANKED', 'DATE_PICKER');
CREATE TYPE notification_type AS ENUM ('INFO', 'SUCCESS', 'WARNING', 'ERROR', 'INVITATION', 'REMINDER', 'ANNOUNCEMENT');

-- Profiles table (extends auth.users)
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  phone TEXT,
  avatar_url TEXT,
  date_of_birth DATE,
  emergency_contact_name TEXT,
  emergency_contact_phone TEXT,
  dietary_restrictions TEXT,
  medical_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- User roles table
CREATE TABLE user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role user_role NOT NULL,
  assigned_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, role)
);

-- Families table
CREATE TABLE families (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  created_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Family members table
CREATE TABLE family_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role family_role NOT NULL DEFAULT 'DEPENDENT',
  display_order INTEGER NOT NULL DEFAULT 0,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(family_id, user_id)
);

-- Invitations table
CREATE TABLE invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  family_id UUID REFERENCES families(id) ON DELETE SET NULL,
  invited_by UUID NOT NULL REFERENCES auth.users(id),
  role user_role NOT NULL DEFAULT 'MEMBER',
  token TEXT NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(32), 'hex'),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '7 days'),
  status invitation_status NOT NULL DEFAULT 'PENDING',
  accepted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Picnics table
CREATE TABLE picnics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME,
  venue_name TEXT NOT NULL,
  venue_address TEXT NOT NULL,
  venue_lat NUMERIC(10, 8),
  venue_lng NUMERIC(11, 8),
  max_attendees INTEGER,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Picnic RSVPs table
CREATE TABLE picnic_rsvps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  picnic_id UUID NOT NULL REFERENCES picnics(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status rsvp_status NOT NULL DEFAULT 'PENDING',
  adults_count INTEGER NOT NULL DEFAULT 1,
  children_count INTEGER NOT NULL DEFAULT 0,
  dietary_notes TEXT,
  transport_needed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(picnic_id, user_id)
);

-- Contributions table
CREATE TABLE contributions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  picnic_id UUID NOT NULL REFERENCES picnics(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  amount_paise BIGINT NOT NULL CHECK (amount_paise >= 0),
  status contribution_status NOT NULL DEFAULT 'PLEDGED',
  payment_method TEXT,
  transaction_ref TEXT,
  pledged_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  received_at TIMESTAMPTZ,
  notes TEXT
);

-- Expenses table
CREATE TABLE expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  picnic_id UUID NOT NULL REFERENCES picnics(id) ON DELETE CASCADE,
  category expense_category NOT NULL,
  description TEXT NOT NULL,
  amount_paise BIGINT NOT NULL CHECK (amount_paise >= 0),
  paid_by UUID NOT NULL REFERENCES auth.users(id),
  receipt_url TEXT,
  expense_date DATE NOT NULL,
  is_reimbursable BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Financial transactions table
CREATE TABLE financial_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  picnic_id UUID NOT NULL REFERENCES picnics(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type transaction_type NOT NULL,
  amount_paise BIGINT NOT NULL,
  description TEXT,
  reference_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Gallery albums table
CREATE TABLE gallery_albums (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  picnic_id UUID NOT NULL REFERENCES picnics(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  cover_image_url TEXT,
  is_public BOOLEAN NOT NULL DEFAULT FALSE,
  created_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Gallery images table
CREATE TABLE gallery_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  album_id UUID NOT NULL REFERENCES gallery_albums(id) ON DELETE CASCADE,
  file_path TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_size BIGINT NOT NULL,
  mime_type TEXT NOT NULL,
  width INTEGER,
  height INTEGER,
  caption TEXT,
  uploaded_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Memories table
CREATE TABLE memories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  picnic_id UUID NOT NULL REFERENCES picnics(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  memory_date DATE NOT NULL,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Polls table
CREATE TABLE polls (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  picnic_id UUID NOT NULL REFERENCES picnics(id) ON DELETE CASCADE,
  question TEXT NOT NULL,
  type poll_type NOT NULL DEFAULT 'SINGLE_CHOICE',
  options TEXT[] NOT NULL DEFAULT '{}',
  allow_write_in BOOLEAN NOT NULL DEFAULT FALSE,
  closes_at TIMESTAMPTZ,
  created_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Poll responses table
CREATE TABLE poll_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  poll_id UUID NOT NULL REFERENCES polls(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  selected_options TEXT[] NOT NULL DEFAULT '{}',
  write_in_text TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(poll_id, user_id)
);

-- Notifications table
CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type notification_type NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  reference_type TEXT,
  reference_id UUID,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Audit logs table
CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id UUID,
  old_values JSONB,
  new_values JSONB,
  ip_address INET,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX idx_profiles_email ON profiles(email);
CREATE INDEX idx_user_roles_user_id ON user_roles(user_id);
CREATE INDEX idx_user_roles_role ON user_roles(role);
CREATE INDEX idx_families_created_by ON families(created_by);
CREATE INDEX idx_family_members_family_id ON family_members(family_id);
CREATE INDEX idx_family_members_user_id ON family_members(user_id);
CREATE INDEX idx_invitations_email ON invitations(email);
CREATE INDEX idx_invitations_token ON invitations(token);
CREATE INDEX idx_invitations_status ON invitations(status);
CREATE INDEX idx_invitations_expires_at ON invitations(expires_at);
CREATE INDEX idx_picnics_date ON picnics(date);
CREATE INDEX idx_picnics_is_active ON picnics(is_active);
CREATE INDEX idx_picnics_created_by ON picnics(created_by);
CREATE INDEX idx_picnic_rsvps_picnic_id ON picnic_rsvps(picnic_id);
CREATE INDEX idx_picnic_rsvps_user_id ON picnic_rsvps(user_id);
CREATE INDEX idx_contributions_picnic_id ON contributions(picnic_id);
CREATE INDEX idx_contributions_user_id ON contributions(user_id);
CREATE INDEX idx_contributions_status ON contributions(status);
CREATE INDEX idx_expenses_picnic_id ON expenses(picnic_id);
CREATE INDEX idx_expenses_category ON expenses(category);
CREATE INDEX idx_expenses_paid_by ON expenses(paid_by);
CREATE INDEX idx_financial_transactions_picnic_id ON financial_transactions(picnic_id);
CREATE INDEX idx_financial_transactions_user_id ON financial_transactions(user_id);
CREATE INDEX idx_gallery_albums_picnic_id ON gallery_albums(picnic_id);
CREATE INDEX idx_gallery_images_album_id ON gallery_images(album_id);
CREATE INDEX idx_memories_picnic_id ON memories(picnic_id);
CREATE INDEX idx_memories_user_id ON memories(user_id);
CREATE INDEX idx_polls_picnic_id ON polls(picnic_id);
CREATE INDEX idx_poll_responses_poll_id ON poll_responses(poll_id);
CREATE INDEX idx_poll_responses_user_id ON poll_responses(user_id);
CREATE INDEX idx_notifications_user_id ON notifications(user_id);
CREATE INDEX idx_notifications_is_read ON notifications(is_read);
CREATE INDEX idx_audit_logs_user_id ON audit_logs(user_id);
CREATE INDEX idx_audit_logs_resource ON audit_logs(resource_type, resource_id);
CREATE INDEX idx_audit_logs_created_at ON audit_logs(created_at);

-- Updated at trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply updated_at triggers
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_families_updated_at BEFORE UPDATE ON families FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_picnics_updated_at BEFORE UPDATE ON picnics FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_picnic_rsvps_updated_at BEFORE UPDATE ON picnic_rsvps FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_expenses_updated_at BEFORE UPDATE ON expenses FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_gallery_albums_updated_at BEFORE UPDATE ON gallery_albums FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_memories_updated_at BEFORE UPDATE ON memories FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_polls_updated_at BEFORE UPDATE ON polls FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Function to create profile on user signup
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO profiles (id, email, full_name)
  VALUES (NEW.id, NEW.email, COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email));
  RETURN NEW;
EXCEPTION WHEN unique_violation THEN
  -- Profile already exists, update it
  UPDATE profiles
  SET email = NEW.email,
      full_name = COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
      updated_at = NOW()
  WHERE id = NEW.id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- Function to check if user has role
CREATE OR REPLACE FUNCTION has_role(user_uuid UUID, role_name user_role)
RETURNS BOOLEAN AS $$
DECLARE
  result BOOLEAN;
BEGIN
  SELECT EXISTS(
    SELECT 1 FROM user_roles
    WHERE user_id = user_uuid AND role = role_name
  ) INTO result;
  RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get user's highest role
CREATE OR REPLACE FUNCTION get_user_highest_role(user_uuid UUID)
RETURNS user_role AS $$
DECLARE
  result user_role;
BEGIN
  SELECT role INTO result
  FROM user_roles
  WHERE user_id = user_uuid
  ORDER BY CASE role
    WHEN 'SUPER_ADMIN' THEN 3
    WHEN 'PICNIC_ADMIN' THEN 2
    WHEN 'MEMBER' THEN 1
  END DESC
  LIMIT 1;
  RETURN COALESCE(result, 'MEMBER');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to check if user is family head
CREATE OR REPLACE FUNCTION is_family_head(user_uuid UUID, family_uuid UUID)
RETURNS BOOLEAN AS $$
DECLARE
  result BOOLEAN;
BEGIN
  SELECT EXISTS(
    SELECT 1 FROM family_members
    WHERE user_id = user_uuid AND family_id = family_uuid AND role = 'HEAD'
  ) INTO result;
  RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get family members with profiles
CREATE OR REPLACE FUNCTION get_family_members(family_uuid UUID)
RETURNS TABLE (
  id UUID,
  family_id UUID,
  user_id UUID,
  role family_role,
  display_order INTEGER,
  joined_at TIMESTAMPTZ,
  profile_id UUID,
  profile_email TEXT,
  profile_full_name TEXT,
  profile_avatar_url TEXT,
  profile_phone TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    fm.id,
    fm.family_id,
    fm.user_id,
    fm.role,
    fm.display_order,
    fm.joined_at,
    p.id as profile_id,
    p.email as profile_email,
    p.full_name as profile_full_name,
    p.avatar_url as profile_avatar_url,
    p.phone as profile_phone
  FROM family_members fm
  JOIN profiles p ON p.id = fm.user_id
  WHERE fm.family_id = family_uuid
  ORDER BY fm.display_order, fm.joined_at;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to calculate picnic financial summary
CREATE OR REPLACE FUNCTION get_picnic_financial_summary(picnic_uuid UUID)
RETURNS TABLE (
  total_pledged_paise BIGINT,
  total_received_paise BIGINT,
  total_expenses_paise BIGINT,
  net_balance_paise BIGINT,
  contributor_count BIGINT,
  expense_count BIGINT
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    COALESCE(SUM(CASE WHEN c.status IN ('PLEDGED', 'RECEIVED') THEN c.amount_paise ELSE 0 END), 0) as total_pledged_paise,
    COALESCE(SUM(CASE WHEN c.status = 'RECEIVED' THEN c.amount_paise ELSE 0 END), 0) as total_received_paise,
    COALESCE(SUM(e.amount_paise), 0) as total_expenses_paise,
    COALESCE(SUM(CASE WHEN c.status = 'RECEIVED' THEN c.amount_paise ELSE 0 END), 0) - COALESCE(SUM(e.amount_paise), 0) as net_balance_paise,
    COUNT(DISTINCT c.user_id) FILTER (WHERE c.status IN ('PLEDGED', 'RECEIVED')) as contributor_count,
    COUNT(e.id) as expense_count
  FROM contributions c
  FULL OUTER JOIN expenses e ON e.picnic_id = c.picnic_id
  WHERE c.picnic_id = picnic_uuid OR e.picnic_id = picnic_uuid;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to log audit events
CREATE OR REPLACE FUNCTION log_audit_event(
  p_action TEXT,
  p_resource_type TEXT,
  p_user_id UUID DEFAULT NULL,
  p_resource_id UUID DEFAULT NULL,
  p_old_values JSONB DEFAULT NULL,
  p_new_values JSONB DEFAULT NULL,
  p_ip_address INET DEFAULT NULL,
  p_user_agent TEXT DEFAULT NULL
) RETURNS VOID AS $$
BEGIN
  INSERT INTO audit_logs (user_id, action, resource_type, resource_id, old_values, new_values, ip_address, user_agent)
  VALUES (p_user_id, p_action, p_resource_type, p_resource_id, p_old_values, p_new_values, p_ip_address, p_user_agent);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;