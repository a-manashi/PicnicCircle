-- Enable Row Level Security on all tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE families ENABLE ROW LEVEL SECURITY;
ALTER TABLE family_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE picnics ENABLE ROW LEVEL SECURITY;
ALTER TABLE picnic_rsvps ENABLE ROW LEVEL SECURITY;
ALTER TABLE contributions ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE financial_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE gallery_albums ENABLE ROW LEVEL SECURITY;
ALTER TABLE gallery_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE memories ENABLE ROW LEVEL SECURITY;
ALTER TABLE polls ENABLE ROW LEVEL SECURITY;
ALTER TABLE poll_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Profiles policies
-- Users can view their own profile and profiles of family members
CREATE POLICY "Users can view own profile" ON profiles
  FOR SELECT USING (auth.uid() = id);

CREATE POLICY "Users can view family member profiles" ON profiles
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM family_members fm1
      JOIN family_members fm2 ON fm1.family_id = fm2.family_id
      WHERE fm1.user_id = auth.uid() AND fm2.user_id = profiles.id
    )
  );

-- Super admins can view all profiles
CREATE POLICY "Super admins can view all profiles" ON profiles
  FOR SELECT USING (has_role(auth.uid(), 'SUPER_ADMIN'));

-- Users can update their own profile
CREATE POLICY "Users can update own profile" ON profiles
  FOR UPDATE USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Super admins can update any profile
CREATE POLICY "Super admins can update any profile" ON profiles
  FOR UPDATE USING (has_role(auth.uid(), 'SUPER_ADMIN'))
  WITH CHECK (has_role(auth.uid(), 'SUPER_ADMIN'));

-- User roles policies
-- Users can view their own roles
CREATE POLICY "Users can view own roles" ON user_roles
  FOR SELECT USING (auth.uid() = user_id);

-- Super admins can view all roles
CREATE POLICY "Super admins can view all roles" ON user_roles
  FOR SELECT USING (has_role(auth.uid(), 'SUPER_ADMIN'));

-- Super admins can manage all roles
CREATE POLICY "Super admins can manage roles" ON user_roles
  FOR ALL USING (has_role(auth.uid(), 'SUPER_ADMIN'))
  WITH CHECK (has_role(auth.uid(), 'SUPER_ADMIN'));

-- Families policies
-- Users can view families they belong to
CREATE POLICY "Users can view own families" ON families
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM family_members
      WHERE family_members.family_id = families.id
      AND family_members.user_id = auth.uid()
    )
  );

-- Super admins can view all families
CREATE POLICY "Super admins can view all families" ON families
  FOR SELECT USING (has_role(auth.uid(), 'SUPER_ADMIN'));

-- Family heads can update their family
CREATE POLICY "Family heads can update family" ON families
  FOR UPDATE USING (is_family_head(auth.uid(), id))
  WITH CHECK (is_family_head(auth.uid(), id));

-- Super admins can update any family
CREATE POLICY "Super admins can update any family" ON families
  FOR UPDATE USING (has_role(auth.uid(), 'SUPER_ADMIN'))
  WITH CHECK (has_role(auth.uid(), 'SUPER_ADMIN'));

-- Users can create families (they become head)
CREATE POLICY "Users can create families" ON families
  FOR INSERT WITH CHECK (auth.uid() = created_by);

-- Super admins can delete families
CREATE POLICY "Super admins can delete families" ON families
  FOR DELETE USING (has_role(auth.uid(), 'SUPER_ADMIN'));

-- Family members policies
-- Users can view family members of their families
CREATE POLICY "Users can view family members" ON family_members
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM family_members fm
      WHERE fm.family_id = family_members.family_id
      AND fm.user_id = auth.uid()
    )
  );

-- Super admins can view all family members
CREATE POLICY "Super admins can view all family members" ON family_members
  FOR SELECT USING (has_role(auth.uid(), 'SUPER_ADMIN'));

-- Family heads can manage family members
CREATE POLICY "Family heads can manage members" ON family_members
  FOR ALL USING (is_family_head(auth.uid(), family_id))
  WITH CHECK (is_family_head(auth.uid(), family_id));

-- Super admins can manage all family members
CREATE POLICY "Super admins can manage all family members" ON family_members
  FOR ALL USING (has_role(auth.uid(), 'SUPER_ADMIN'))
  WITH CHECK (has_role(auth.uid(), 'SUPER_ADMIN'));

-- Invitations policies
-- Users can view invitations they sent
CREATE POLICY "Users can view sent invitations" ON invitations
  FOR SELECT USING (auth.uid() = invited_by);

-- Users can view invitations for their email
CREATE POLICY "Users can view invitations for email" ON invitations
  FOR SELECT USING (auth.email() = email);

-- Family heads can view invitations for their family
CREATE POLICY "Family heads can view family invitations" ON invitations
  FOR SELECT USING (
    family_id IS NOT NULL AND is_family_head(auth.uid(), family_id)
  );

-- Super admins can view all invitations
CREATE POLICY "Super admins can view all invitations" ON invitations
  FOR SELECT USING (has_role(auth.uid(), 'SUPER_ADMIN'));

-- Authenticated users can create invitations
CREATE POLICY "Authenticated users can create invitations" ON invitations
  FOR INSERT WITH CHECK (auth.uid() = invited_by);

-- Inviters and super admins can update invitations
CREATE POLICY "Inviters can update invitations" ON invitations
  FOR UPDATE USING (auth.uid() = invited_by OR has_role(auth.uid(), 'SUPER_ADMIN'))
  WITH CHECK (auth.uid() = invited_by OR has_role(auth.uid(), 'SUPER_ADMIN'));

-- Picnics policies
-- Users can view active picnics
CREATE POLICY "Users can view active picnics" ON picnics
  FOR SELECT USING (is_active = TRUE);

-- Users can view picnics they created
CREATE POLICY "Users can view own picnics" ON picnics
  FOR SELECT USING (auth.uid() = created_by);

-- Picnic admins and super admins can view all picnics
CREATE POLICY "Admins can view all picnics" ON picnics
  FOR SELECT USING (has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'));

-- Picnic admins and super admins can create picnics
CREATE POLICY "Admins can create picnics" ON picnics
  FOR INSERT WITH CHECK (has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'));

-- Picnic creators, picnic admins, and super admins can update picnics
CREATE POLICY "Creators and admins can update picnics" ON picnics
  FOR UPDATE USING (
    auth.uid() = created_by
    OR has_role(auth.uid(), 'SUPER_ADMIN')
    OR has_role(auth.uid(), 'PICNIC_ADMIN')
  )
  WITH CHECK (
    auth.uid() = created_by
    OR has_role(auth.uid(), 'SUPER_ADMIN')
    OR has_role(auth.uid(), 'PICNIC_ADMIN')
  );

-- Picnic creators, picnic admins, and super admins can delete picnics
CREATE POLICY "Creators and admins can delete picnics" ON picnics
  FOR DELETE USING (
    auth.uid() = created_by
    OR has_role(auth.uid(), 'SUPER_ADMIN')
    OR has_role(auth.uid(), 'PICNIC_ADMIN')
  );

-- Picnic RSVPs policies
-- Users can view RSVPs for picnics they can view
CREATE POLICY "Users can view picnic RSVPs" ON picnic_rsvps
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM picnics p
      WHERE p.id = picnic_rsvps.picnic_id
      AND (p.is_active = TRUE OR p.created_by = auth.uid() OR has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'))
    )
  );

-- Users can manage their own RSVP
CREATE POLICY "Users can manage own RSVP" ON picnic_rsvps
  FOR ALL USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Picnic admins and super admins can view all RSVPs
CREATE POLICY "Admins can view all RSVPs" ON picnic_rsvps
  FOR SELECT USING (has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'));

-- Contributions policies
-- Users can view contributions for picnics they can view
CREATE POLICY "Users can view picnic contributions" ON contributions
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM picnics p
      WHERE p.id = contributions.picnic_id
      AND (p.is_active = TRUE OR p.created_by = auth.uid() OR has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'))
    )
  );

-- Users can manage their own contributions
CREATE POLICY "Users can manage own contributions" ON contributions
  FOR ALL USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Picnic admins and super admins can view all contributions
CREATE POLICY "Admins can view all contributions" ON contributions
  FOR SELECT USING (has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'));

-- Picnic admins and super admins can update contribution status
CREATE POLICY "Admins can update contributions" ON contributions
  FOR UPDATE USING (has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'))
  WITH CHECK (has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'));

-- Expenses policies
-- Users can view expenses for picnics they can view
CREATE POLICY "Users can view picnic expenses" ON expenses
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM picnics p
      WHERE p.id = expenses.picnic_id
      AND (p.is_active = TRUE OR p.created_by = auth.uid() OR has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'))
    )
  );

-- Users can manage their own expenses
CREATE POLICY "Users can manage own expenses" ON expenses
  FOR ALL USING (auth.uid() = paid_by)
  WITH CHECK (auth.uid() = paid_by);

-- Picnic admins and super admins can view all expenses
CREATE POLICY "Admins can view all expenses" ON expenses
  FOR SELECT USING (has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'));

-- Picnic admins and super admins can manage all expenses
CREATE POLICY "Admins can manage all expenses" ON expenses
  FOR ALL USING (has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'))
  WITH CHECK (has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'));

-- Financial transactions policies
-- Users can view transactions for picnics they can view
CREATE POLICY "Users can view picnic transactions" ON financial_transactions
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM picnics p
      WHERE p.id = financial_transactions.picnic_id
      AND (p.is_active = TRUE OR p.created_by = auth.uid() OR has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'))
    )
  );

-- Picnic admins and super admins can view all transactions
CREATE POLICY "Admins can view all transactions" ON financial_transactions
  FOR SELECT USING (has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'));

-- Gallery albums policies
-- Users can view public albums for picnics they can view
CREATE POLICY "Users can view public albums" ON gallery_albums
  FOR SELECT USING (
    is_public = TRUE
    AND EXISTS (
      SELECT 1 FROM picnics p
      WHERE p.id = gallery_albums.picnic_id
      AND (p.is_active = TRUE OR p.created_by = auth.uid() OR has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'))
    )
  );

-- Users can view albums they created
CREATE POLICY "Users can view own albums" ON gallery_albums
  FOR SELECT USING (auth.uid() = created_by);

-- Picnic admins and super admins can view all albums
CREATE POLICY "Admins can view all albums" ON gallery_albums
  FOR SELECT USING (has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'));

-- Users can create albums for picnics they can access
CREATE POLICY "Users can create albums" ON gallery_albums
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM picnics p
      WHERE p.id = gallery_albums.picnic_id
      AND (p.is_active = TRUE OR p.created_by = auth.uid() OR has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'))
    )
    AND auth.uid() = created_by
  );

-- Album creators, picnic admins, and super admins can update albums
CREATE POLICY "Creators and admins can update albums" ON gallery_albums
  FOR UPDATE USING (
    auth.uid() = created_by
    OR has_role(auth.uid(), 'SUPER_ADMIN')
    OR has_role(auth.uid(), 'PICNIC_ADMIN')
  )
  WITH CHECK (
    auth.uid() = created_by
    OR has_role(auth.uid(), 'SUPER_ADMIN')
    OR has_role(auth.uid(), 'PICNIC_ADMIN')
  );

-- Gallery images policies
-- Users can view images in albums they can view
CREATE POLICY "Users can view album images" ON gallery_images
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM gallery_albums ga
      JOIN picnics p ON p.id = ga.picnic_id
      WHERE ga.id = gallery_images.album_id
      AND (ga.is_public = TRUE OR ga.created_by = auth.uid() OR has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'))
    )
  );

-- Users can upload images to albums they have access to
CREATE POLICY "Users can upload images" ON gallery_images
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM gallery_albums ga
      JOIN picnics p ON p.id = ga.picnic_id
      WHERE ga.id = gallery_images.album_id
      AND (ga.created_by = auth.uid() OR has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'))
    )
    AND auth.uid() = uploaded_by
  );

-- Image uploaders, album creators, picnic admins, and super admins can update images
CREATE POLICY "Uploaders and admins can update images" ON gallery_images
  FOR UPDATE USING (
    auth.uid() = uploaded_by
    OR EXISTS (
      SELECT 1 FROM gallery_albums ga
      WHERE ga.id = gallery_images.album_id
      AND (ga.created_by = auth.uid() OR has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'))
    )
  )
  WITH CHECK (
    auth.uid() = uploaded_by
    OR EXISTS (
      SELECT 1 FROM gallery_albums ga
      WHERE ga.id = gallery_images.album_id
      AND (ga.created_by = auth.uid() OR has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'))
    )
  );

-- Memories policies
-- Users can view memories for picnics they can view
CREATE POLICY "Users can view picnic memories" ON memories
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM picnics p
      WHERE p.id = memories.picnic_id
      AND (p.is_active = TRUE OR p.created_by = auth.uid() OR has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'))
    )
  );

-- Users can manage their own memories
CREATE POLICY "Users can manage own memories" ON memories
  FOR ALL USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Picnic admins and super admins can view all memories
CREATE POLICY "Admins can view all memories" ON memories
  FOR SELECT USING (has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'));

-- Polls policies
-- Users can view polls for picnics they can view
CREATE POLICY "Users can view picnic polls" ON polls
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM picnics p
      WHERE p.id = polls.picnic_id
      AND (p.is_active = TRUE OR p.created_by = auth.uid() OR has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'))
    )
  );

-- Picnic admins and super admins can manage polls
CREATE POLICY "Admins can manage polls" ON polls
  FOR ALL USING (has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'))
  WITH CHECK (has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'));

-- Poll responses policies
-- Users can view responses for polls they can view
CREATE POLICY "Users can view poll responses" ON poll_responses
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM polls po
      JOIN picnics p ON p.id = po.picnic_id
      WHERE po.id = poll_responses.poll_id
      AND (p.is_active = TRUE OR p.created_by = auth.uid() OR has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'))
    )
  );

-- Users can manage their own poll responses
CREATE POLICY "Users can manage own poll responses" ON poll_responses
  FOR ALL USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Picnic admins and super admins can view all poll responses
CREATE POLICY "Admins can view all poll responses" ON poll_responses
  FOR SELECT USING (has_role(auth.uid(), 'SUPER_ADMIN') OR has_role(auth.uid(), 'PICNIC_ADMIN'));

-- Notifications policies
-- Users can view their own notifications
CREATE POLICY "Users can view own notifications" ON notifications
  FOR SELECT USING (auth.uid() = user_id);

-- Users can update their own notifications (mark as read)
CREATE POLICY "Users can update own notifications" ON notifications
  FOR UPDATE USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- System can create notifications (via service role)
-- No policy needed for INSERT as it's done via service role

-- Audit logs policies
-- Super admins can view all audit logs
CREATE POLICY "Super admins can view audit logs" ON audit_logs
  FOR SELECT USING (has_role(auth.uid(), 'SUPER_ADMIN'));

-- Users can view their own audit logs
CREATE POLICY "Users can view own audit logs" ON audit_logs
  FOR SELECT USING (auth.uid() = user_id);