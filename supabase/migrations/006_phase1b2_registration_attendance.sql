-- Phase 1B.2: Family Registration and Attendance Management
-- New tables for family-based picnic registration with participant selection and attendance tracking

-- Registration status enum
CREATE TYPE registration_status AS ENUM ('DRAFT', 'CONFIRMED', 'CANCELLED');

-- Attendance status enum
CREATE TYPE attendance_status AS ENUM ('NOT_CHECKED_IN', 'CHECKED_IN', 'CHECKED_OUT');

-- Participant role in registration
CREATE TYPE participant_role AS ENUM ('ADULT', 'CHILD');

-- Family picnic registrations table
CREATE TABLE IF NOT EXISTS picnic_registrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  picnic_id UUID NOT NULL REFERENCES picnics(id) ON DELETE CASCADE,
  family_id UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  registered_by UUID NOT NULL REFERENCES auth.users(id),
  status registration_status NOT NULL DEFAULT 'DRAFT',
  total_adults INTEGER NOT NULL DEFAULT 0 CHECK (total_adults >= 0),
  total_children INTEGER NOT NULL DEFAULT 0 CHECK (total_children >= 0),
  dietary_notes TEXT,
  transport_needed BOOLEAN NOT NULL DEFAULT FALSE,
  special_requests TEXT,
  confirmed_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  cancellation_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  -- Ensure one registration per family per picnic
  UNIQUE(picnic_id, family_id)
);

-- Registration participants table (family members attending)
CREATE TABLE IF NOT EXISTS registration_participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_id UUID NOT NULL REFERENCES picnic_registrations(id) ON DELETE CASCADE,
  family_member_id UUID NOT NULL REFERENCES family_members(id) ON DELETE CASCADE,
  role participant_role NOT NULL DEFAULT 'ADULT',
  attendance_status attendance_status NOT NULL DEFAULT 'NOT_CHECKED_IN',
  checked_in_at TIMESTAMPTZ,
  checked_out_at TIMESTAMPTZ,
  checked_in_by UUID REFERENCES auth.users(id),
  checked_out_by UUID REFERENCES auth.users(id),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  -- Ensure a family member can only be registered once per registration
  UNIQUE(registration_id, family_member_id)
);

-- Attendance check-in/out logs for audit trail
CREATE TABLE IF NOT EXISTS attendance_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_id UUID NOT NULL REFERENCES picnic_registrations(id) ON DELETE CASCADE,
  participant_id UUID NOT NULL REFERENCES registration_participants(id) ON DELETE CASCADE,
  action TEXT NOT NULL CHECK (action IN ('CHECK_IN', 'CHECK_OUT')),
  performed_by UUID NOT NULL REFERENCES auth.users(id),
  performed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  notes TEXT
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_picnic_registrations_picnic_id ON picnic_registrations(picnic_id);
CREATE INDEX IF NOT EXISTS idx_picnic_registrations_family_id ON picnic_registrations(family_id);
CREATE INDEX IF NOT EXISTS idx_picnic_registrations_status ON picnic_registrations(status);
CREATE INDEX IF NOT EXISTS idx_picnic_registrations_registered_by ON picnic_registrations(registered_by);
CREATE INDEX IF NOT EXISTS idx_registration_participants_registration_id ON registration_participants(registration_id);
CREATE INDEX IF NOT EXISTS idx_registration_participants_family_member_id ON registration_participants(family_member_id);
CREATE INDEX IF NOT EXISTS idx_registration_participants_attendance_status ON registration_participants(attendance_status);
CREATE INDEX IF NOT EXISTS idx_attendance_logs_registration_id ON attendance_logs(registration_id);
CREATE INDEX IF NOT EXISTS idx_attendance_logs_participant_id ON attendance_logs(participant_id);
CREATE INDEX IF NOT EXISTS idx_attendance_logs_performed_at ON attendance_logs(performed_at);

-- Updated at triggers
CREATE TRIGGER update_picnic_registrations_updated_at BEFORE UPDATE ON picnic_registrations FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_registration_participants_updated_at BEFORE UPDATE ON registration_participants FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- RLS Policies for picnic_registrations
ALTER TABLE picnic_registrations ENABLE ROW LEVEL SECURITY;

-- Users can view registrations for picnics they have access to
CREATE POLICY "Users can view registrations for accessible picnics" ON picnic_registrations
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM picnics p
      WHERE p.id = picnic_registrations.picnic_id
      AND (
        p.is_active = TRUE
        OR p.created_by = auth.uid()
        OR has_role(auth.uid(), 'SUPER_ADMIN')
        OR has_role(auth.uid(), 'PICNIC_ADMIN')
        OR EXISTS (
          SELECT 1 FROM family_members fm
          WHERE fm.family_id = p.family_id
          AND fm.user_id = auth.uid()
        )
      )
    )
  );

-- Users can view their own family's registrations
CREATE POLICY "Users can view own family registrations" ON picnic_registrations
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM family_members fm
      WHERE fm.family_id = picnic_registrations.family_id
      AND fm.user_id = auth.uid()
    )
  );

-- Family heads and admins can create registrations for their family
CREATE POLICY "Family heads can create registrations" ON picnic_registrations
  FOR INSERT WITH CHECK (
    auth.uid() = registered_by
    AND EXISTS (
      SELECT 1 FROM family_members fm
      WHERE fm.family_id = picnic_registrations.family_id
      AND fm.user_id = auth.uid()
      AND fm.role IN ('HEAD', 'SPOUSE')
    )
    AND EXISTS (
      SELECT 1 FROM picnics p
      WHERE p.id = picnic_registrations.picnic_id
      AND p.is_active = TRUE
      AND (p.rsvp_deadline IS NULL OR p.rsvp_deadline > NOW())
    )
  );

-- Super admins and picnic admins can create registrations for any family
CREATE POLICY "Admins can create registrations for any family" ON picnic_registrations
  FOR INSERT WITH CHECK (
    has_role(auth.uid(), 'SUPER_ADMIN')
    OR has_role(auth.uid(), 'PICNIC_ADMIN')
  );

-- Family heads can update their family's registration (before deadline)
CREATE POLICY "Family heads can update own registration" ON picnic_registrations
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM family_members fm
      WHERE fm.family_id = picnic_registrations.family_id
      AND fm.user_id = auth.uid()
      AND fm.role IN ('HEAD', 'SPOUSE')
    )
    AND EXISTS (
      SELECT 1 FROM picnics p
      WHERE p.id = picnic_registrations.picnic_id
      AND (p.rsvp_deadline IS NULL OR p.rsvp_deadline > NOW())
    )
    AND status = 'DRAFT'
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM family_members fm
      WHERE fm.family_id = picnic_registrations.family_id
      AND fm.user_id = auth.uid()
      AND fm.role IN ('HEAD', 'SPOUSE')
    )
  );

-- Super admins and picnic admins can update any registration
CREATE POLICY "Admins can update any registration" ON picnic_registrations
  FOR UPDATE USING (
    has_role(auth.uid(), 'SUPER_ADMIN')
    OR has_role(auth.uid(), 'PICNIC_ADMIN')
  )
  WITH CHECK (
    has_role(auth.uid(), 'SUPER_ADMIN')
    OR has_role(auth.uid(), 'PICNIC_ADMIN')
  );

-- Family heads can cancel their family's registration (before deadline)
CREATE POLICY "Family heads can cancel own registration" ON picnic_registrations
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM family_members fm
      WHERE fm.family_id = picnic_registrations.family_id
      AND fm.user_id = auth.uid()
      AND fm.role IN ('HEAD', 'SPOUSE')
    )
    AND EXISTS (
      SELECT 1 FROM picnics p
      WHERE p.id = picnic_registrations.picnic_id
      AND (p.rsvp_deadline IS NULL OR p.rsvp_deadline > NOW())
    )
    AND status IN ('DRAFT', 'CONFIRMED')
  )
  WITH CHECK (
    status = 'CANCELLED'
    AND cancelled_at IS NOT NULL
    AND cancellation_reason IS NOT NULL
  );

-- Admins can cancel any registration
CREATE POLICY "Admins can cancel any registration" ON picnic_registrations
  FOR UPDATE USING (
    has_role(auth.uid(), 'SUPER_ADMIN')
    OR has_role(auth.uid(), 'PICNIC_ADMIN')
  )
  WITH CHECK (
    status = 'CANCELLED'
    AND cancelled_at IS NOT NULL
    AND cancellation_reason IS NOT NULL
  );

-- Super admins can delete registrations
CREATE POLICY "Super admins can delete registrations" ON picnic_registrations
  FOR DELETE USING (has_role(auth.uid(), 'SUPER_ADMIN'));

-- RLS Policies for registration_participants
ALTER TABLE registration_participants ENABLE ROW LEVEL SECURITY;

-- Users can view participants for accessible registrations
CREATE POLICY "Users can view participants for accessible registrations" ON registration_participants
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM picnic_registrations pr
      JOIN picnics p ON p.id = pr.picnic_id
      WHERE pr.id = registration_participants.registration_id
      AND (
        p.is_active = TRUE
        OR p.created_by = auth.uid()
        OR has_role(auth.uid(), 'SUPER_ADMIN')
        OR has_role(auth.uid(), 'PICNIC_ADMIN')
        OR EXISTS (
          SELECT 1 FROM family_members fm
          WHERE fm.family_id = p.family_id
          AND fm.user_id = auth.uid()
        )
      )
    )
  );

-- Users can view their own family's participants
CREATE POLICY "Users can view own family participants" ON registration_participants
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM picnic_registrations pr
      JOIN family_members fm ON fm.family_id = pr.family_id
      WHERE pr.id = registration_participants.registration_id
      AND fm.user_id = auth.uid()
    )
  );

-- Family heads can add participants to their family's registration (draft status)
CREATE POLICY "Family heads can add participants" ON registration_participants
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM picnic_registrations pr
      JOIN family_members fm ON fm.family_id = pr.family_id
      WHERE pr.id = registration_participants.registration_id
      AND fm.user_id = auth.uid()
      AND fm.role IN ('HEAD', 'SPOUSE')
      AND pr.status = 'DRAFT'
    )
    AND EXISTS (
      SELECT 1 FROM family_members fm2
      WHERE fm2.id = registration_participants.family_member_id
      AND fm2.family_id = (
        SELECT family_id FROM picnic_registrations WHERE id = registration_participants.registration_id
      )
    )
  );

-- Family heads can update participants in draft registrations
CREATE POLICY "Family heads can update participants in draft" ON registration_participants
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM picnic_registrations pr
      JOIN family_members fm ON fm.family_id = pr.family_id
      WHERE pr.id = registration_participants.registration_id
      AND fm.user_id = auth.uid()
      AND fm.role IN ('HEAD', 'SPOUSE')
      AND pr.status = 'DRAFT'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM picnic_registrations pr
      JOIN family_members fm ON fm.family_id = pr.family_id
      WHERE pr.id = registration_participants.registration_id
      AND fm.user_id = auth.uid()
      AND fm.role IN ('HEAD', 'SPOUSE')
    )
  );

-- Admins can manage any participants
CREATE POLICY "Admins can manage any participants" ON registration_participants
  FOR ALL USING (
    has_role(auth.uid(), 'SUPER_ADMIN')
    OR has_role(auth.uid(), 'PICNIC_ADMIN')
  )
  WITH CHECK (
    has_role(auth.uid(), 'SUPER_ADMIN')
    OR has_role(auth.uid(), 'PICNIC_ADMIN')
  );

-- RLS Policies for attendance_logs
ALTER TABLE attendance_logs ENABLE ROW LEVEL SECURITY;

-- Users can view attendance logs for accessible registrations
CREATE POLICY "Users can view attendance logs for accessible registrations" ON attendance_logs
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM picnic_registrations pr
      JOIN picnics p ON p.id = pr.picnic_id
      WHERE pr.id = attendance_logs.registration_id
      AND (
        p.is_active = TRUE
        OR p.created_by = auth.uid()
        OR has_role(auth.uid(), 'SUPER_ADMIN')
        OR has_role(auth.uid(), 'PICNIC_ADMIN')
        OR EXISTS (
          SELECT 1 FROM family_members fm
          WHERE fm.family_id = p.family_id
          AND fm.user_id = auth.uid()
        )
      )
    )
  );

-- Only admins and picnic organizers can create attendance logs (check-in/out)
CREATE POLICY "Admins and organizers can log attendance" ON attendance_logs
  FOR INSERT WITH CHECK (
    has_role(auth.uid(), 'SUPER_ADMIN')
    OR has_role(auth.uid(), 'PICNIC_ADMIN')
    OR EXISTS (
      SELECT 1 FROM picnic_registrations pr
      JOIN picnics p ON p.id = pr.picnic_id
      WHERE pr.id = attendance_logs.registration_id
      AND p.created_by = auth.uid()
    )
  );

-- SECURITY DEFINER functions for registration and attendance operations

-- Function to create a family registration with participants
CREATE OR REPLACE FUNCTION create_family_registration(
  p_picnic_id UUID,
  p_family_id UUID,
  p_registered_by UUID,
  p_total_adults INTEGER DEFAULT 0,
  p_total_children INTEGER DEFAULT 0,
  p_dietary_notes TEXT DEFAULT NULL,
  p_transport_needed BOOLEAN DEFAULT FALSE,
  p_special_requests TEXT DEFAULT NULL,
  p_participant_ids UUID[] DEFAULT ARRAY[]::UUID[]
) RETURNS UUID AS $$
DECLARE
  v_registration_id UUID;
  v_participant_id UUID;
  v_role participant_role;
  v_count INTEGER := 0;
BEGIN
  -- Validate picnic exists and is active
  IF NOT EXISTS (SELECT 1 FROM picnics WHERE id = p_picnic_id AND is_active = TRUE) THEN
    RAISE EXCEPTION 'Picnic not found or not active';
  END IF;

  -- Validate registration deadline
  IF EXISTS (
    SELECT 1 FROM picnics
    WHERE id = p_picnic_id
    AND rsvp_deadline IS NOT NULL
    AND rsvp_deadline <= NOW()
  ) THEN
    RAISE EXCEPTION 'Registration deadline has passed';
  END IF;

  -- Validate family exists
  IF NOT EXISTS (SELECT 1 FROM families WHERE id = p_family_id) THEN
    RAISE EXCEPTION 'Family not found';
  END IF;

  -- Check if registration already exists for this family/picnic
  IF EXISTS (SELECT 1 FROM picnic_registrations WHERE picnic_id = p_picnic_id AND family_id = p_family_id) THEN
    RAISE EXCEPTION 'Registration already exists for this family';
  END IF;

  -- Validate participant IDs belong to the family
  IF array_length(p_participant_ids, 1) > 0 THEN
    IF EXISTS (
      SELECT 1 FROM unnest(p_participant_ids) AS pid
      WHERE NOT EXISTS (
        SELECT 1 FROM family_members
        WHERE id = pid AND family_id = p_family_id
      )
    ) THEN
      RAISE EXCEPTION 'One or more participants do not belong to this family';
    END IF;
  END IF;

  -- Create registration
  INSERT INTO picnic_registrations (
    picnic_id, family_id, registered_by,
    total_adults, total_children,
    dietary_notes, transport_needed, special_requests,
    status
  ) VALUES (
    p_picnic_id, p_family_id, p_registered_by,
    p_total_adults, p_total_children,
    p_dietary_notes, p_transport_needed, p_special_requests,
    'DRAFT'
  ) RETURNING id INTO v_registration_id;

  -- Add participants
  FOREACH v_participant_id IN ARRAY p_participant_ids LOOP
    -- Determine role based on family member role
    SELECT CASE WHEN role IN ('HEAD', 'SPOUSE') THEN 'ADULT' ELSE 'CHILD' END
    INTO v_role
    FROM family_members WHERE id = v_participant_id;

    INSERT INTO registration_participants (registration_id, family_member_id, role)
    VALUES (v_registration_id, v_participant_id, v_role);
    v_count := v_count + 1;
  END LOOP;

  -- Update counts based on actual participants if provided
  IF v_count > 0 THEN
    UPDATE picnic_registrations
    SET total_adults = (
      SELECT COUNT(*) FROM registration_participants rp
      JOIN family_members fm ON fm.id = rp.family_member_id
      WHERE rp.registration_id = v_registration_id
      AND fm.role IN ('HEAD', 'SPOUSE')
    ),
    total_children = (
      SELECT COUNT(*) FROM registration_participants rp
      JOIN family_members fm ON fm.id = rp.family_member_id
      WHERE rp.registration_id = v_registration_id
      AND fm.role IN ('CHILD', 'DEPENDENT')
    )
    WHERE id = v_registration_id;
  END IF;

  -- Log audit event
  PERFORM log_audit_event(
    'CREATE', 'picnic_registrations', v_registration_id,
    NULL,
    jsonb_build_object(
      'picnic_id', p_picnic_id,
      'family_id', p_family_id,
      'registered_by', p_registered_by,
      'total_adults', p_total_adults,
      'total_children', p_total_children,
      'participant_count', v_count
    ),
    p_registered_by
  );

  RETURN v_registration_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- Function to confirm a registration
CREATE OR REPLACE FUNCTION confirm_registration(
  p_registration_id UUID,
  p_user_id UUID
) RETURNS VOID AS $$
DECLARE
  v_picnic_id UUID;
  v_family_id UUID;
  v_status registration_status;
  v_rsvp_deadline TIMESTAMPTZ;
BEGIN
  SELECT pr.picnic_id, pr.family_id, pr.status, p.rsvp_deadline
  INTO v_picnic_id, v_family_id, v_status, v_rsvp_deadline
  FROM picnic_registrations pr
  JOIN picnics p ON p.id = pr.picnic_id
  WHERE pr.id = p_registration_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Registration not found';
  END IF;

  -- Check deadline
  IF v_rsvp_deadline IS NOT NULL AND v_rsvp_deadline <= NOW() THEN
    RAISE EXCEPTION 'Registration deadline has passed';
  END IF;

  -- Check permission
  IF NOT (
    has_role(p_user_id, 'SUPER_ADMIN')
    OR has_role(p_user_id, 'PICNIC_ADMIN')
    OR EXISTS (
      SELECT 1 FROM family_members fm
      WHERE fm.family_id = v_family_id
      AND fm.user_id = p_user_id
      AND fm.role IN ('HEAD', 'SPOUSE')
    )
  ) THEN
    RAISE EXCEPTION 'Not authorized to confirm this registration';
  END IF;

  IF v_status != 'DRAFT' THEN
    RAISE EXCEPTION 'Only draft registrations can be confirmed';
  END IF;

  -- Must have at least one participant
  IF NOT EXISTS (SELECT 1 FROM registration_participants WHERE registration_id = p_registration_id) THEN
    RAISE EXCEPTION 'Registration must have at least one participant';
  END IF;

  UPDATE picnic_registrations
  SET status = 'CONFIRMED', confirmed_at = NOW()
  WHERE id = p_registration_id;

  -- Log audit event
  PERFORM log_audit_event(
    'CONFIRM', 'picnic_registrations', p_registration_id,
    jsonb_build_object('status', v_status),
    jsonb_build_object('status', 'CONFIRMED', 'confirmed_at', NOW()),
    p_user_id
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- Function to cancel a registration
CREATE OR REPLACE FUNCTION cancel_registration(
  p_registration_id UUID,
  p_user_id UUID,
  p_reason TEXT
) RETURNS VOID AS $$
DECLARE
  v_picnic_id UUID;
  v_family_id UUID;
  v_status registration_status;
  v_rsvp_deadline TIMESTAMPTZ;
BEGIN
  SELECT pr.picnic_id, pr.family_id, pr.status, p.rsvp_deadline
  INTO v_picnic_id, v_family_id, v_status, v_rsvp_deadline
  FROM picnic_registrations pr
  JOIN picnics p ON p.id = pr.picnic_id
  WHERE pr.id = p_registration_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Registration not found';
  END IF;

  -- Check deadline (admins can cancel after deadline)
  IF v_rsvp_deadline IS NOT NULL AND v_rsvp_deadline <= NOW() THEN
    IF NOT (has_role(p_user_id, 'SUPER_ADMIN') OR has_role(p_user_id, 'PICNIC_ADMIN')) THEN
      RAISE EXCEPTION 'Registration deadline has passed';
    END IF;
  END IF;

  -- Check permission
  IF NOT (
    has_role(p_user_id, 'SUPER_ADMIN')
    OR has_role(p_user_id, 'PICNIC_ADMIN')
    OR EXISTS (
      SELECT 1 FROM family_members fm
      WHERE fm.family_id = v_family_id
      AND fm.user_id = p_user_id
      AND fm.role IN ('HEAD', 'SPOUSE')
    )
  ) THEN
    RAISE EXCEPTION 'Not authorized to cancel this registration';
  END IF;

  IF v_status = 'CANCELLED' THEN
    RAISE EXCEPTION 'Registration is already cancelled';
  END IF;

  UPDATE picnic_registrations
  SET status = 'CANCELLED', cancelled_at = NOW(), cancellation_reason = p_reason
  WHERE id = p_registration_id;

  -- Log audit event
  PERFORM log_audit_event(
    'CANCEL', 'picnic_registrations', p_registration_id,
    jsonb_build_object('status', v_status),
    jsonb_build_object('status', 'CANCELLED', 'cancelled_at', NOW(), 'reason', p_reason),
    p_user_id
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- Function to check in a participant
CREATE OR REPLACE FUNCTION check_in_participant(
  p_registration_id UUID,
  p_participant_id UUID,
  p_user_id UUID
) RETURNS VOID AS $$
DECLARE
  v_picnic_id UUID;
  v_status registration_status;
  v_attendance_status attendance_status;
BEGIN
  SELECT pr.picnic_id, pr.status, rp.attendance_status
  INTO v_picnic_id, v_status, v_attendance_status
  FROM picnic_registrations pr
  JOIN registration_participants rp ON rp.registration_id = pr.id
  WHERE pr.id = p_registration_id AND rp.id = p_participant_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Registration or participant not found';
  END IF;

  -- Only confirmed registrations can check in
  IF v_status != 'CONFIRMED' THEN
    RAISE EXCEPTION 'Only confirmed registrations can check in';
  END IF;

  -- Check if already checked in
  IF v_attendance_status = 'CHECKED_IN' THEN
    RAISE EXCEPTION 'Participant is already checked in';
  END IF;

  -- Check permission (organizer, admin)
  IF NOT (
    has_role(p_user_id, 'SUPER_ADMIN')
    OR has_role(p_user_id, 'PICNIC_ADMIN')
    OR EXISTS (
      SELECT 1 FROM picnics p WHERE p.id = v_picnic_id AND p.created_by = p_user_id
    )
  ) THEN
    RAISE EXCEPTION 'Not authorized to check in participants';
  END IF;

  UPDATE registration_participants
  SET attendance_status = 'CHECKED_IN', checked_in_at = NOW(), checked_in_by = p_user_id
  WHERE id = p_participant_id;

  -- Log attendance
  INSERT INTO attendance_logs (registration_id, participant_id, action, performed_by)
  VALUES (p_registration_id, p_participant_id, 'CHECK_IN', p_user_id);

  -- Log audit event
  PERFORM log_audit_event(
    'CHECK_IN', 'registration_participants', p_participant_id,
    jsonb_build_object('attendance_status', v_attendance_status),
    jsonb_build_object('attendance_status', 'CHECKED_IN', 'checked_in_at', NOW(), 'checked_in_by', p_user_id),
    p_user_id
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- Function to check out a participant
CREATE OR REPLACE FUNCTION check_out_participant(
  p_registration_id UUID,
  p_participant_id UUID,
  p_user_id UUID
) RETURNS VOID AS $$
DECLARE
  v_picnic_id UUID;
  v_status registration_status;
  v_attendance_status attendance_status;
BEGIN
  SELECT pr.picnic_id, pr.status, rp.attendance_status
  INTO v_picnic_id, v_status, v_attendance_status
  FROM picnic_registrations pr
  JOIN registration_participants rp ON rp.registration_id = pr.id
  WHERE pr.id = p_registration_id AND rp.id = p_participant_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Registration or participant not found';
  END IF;

  -- Check if checked in
  IF v_attendance_status != 'CHECKED_IN' THEN
    RAISE EXCEPTION 'Participant is not checked in';
  END IF;

  -- Check permission (organizer, admin)
  IF NOT (
    has_role(p_user_id, 'SUPER_ADMIN')
    OR has_role(p_user_id, 'PICNIC_ADMIN')
    OR EXISTS (
      SELECT 1 FROM picnics p WHERE p.id = v_picnic_id AND p.created_by = p_user_id
    )
  ) THEN
    RAISE EXCEPTION 'Not authorized to check out participants';
  END IF;

  UPDATE registration_participants
  SET attendance_status = 'CHECKED_OUT', checked_out_at = NOW(), checked_out_by = p_user_id
  WHERE id = p_participant_id;

  -- Log attendance
  INSERT INTO attendance_logs (registration_id, participant_id, action, performed_by)
  VALUES (p_registration_id, p_participant_id, 'CHECK_OUT', p_user_id);

  -- Log audit event
  PERFORM log_audit_event(
    'CHECK_OUT', 'registration_participants', p_participant_id,
    jsonb_build_object('attendance_status', v_attendance_status),
    jsonb_build_object('attendance_status', 'CHECKED_OUT', 'checked_out_at', NOW(), 'checked_out_by', p_user_id),
    p_user_id
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- Function to get registration with participants for a family/picnic
CREATE OR REPLACE FUNCTION get_family_registration(
  p_picnic_id UUID,
  p_family_id UUID,
  p_user_id UUID
) RETURNS TABLE (
  registration_id UUID,
  status registration_status,
  total_adults INTEGER,
  total_children INTEGER,
  dietary_notes TEXT,
  transport_needed BOOLEAN,
  special_requests TEXT,
  confirmed_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  cancellation_reason TEXT,
  participant_id UUID,
  family_member_id UUID,
  member_user_id UUID,
  member_full_name TEXT,
  member_role FamilyRole,
  participant_role participant_role,
  attendance_status attendance_status,
  checked_in_at TIMESTAMPTZ,
  checked_out_at TIMESTAMPTZ
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    pr.id,
    pr.status,
    pr.total_adults,
    pr.total_children,
    pr.dietary_notes,
    pr.transport_needed,
    pr.special_requests,
    pr.confirmed_at,
    pr.cancelled_at,
    pr.cancellation_reason,
    rp.id as participant_id,
    rp.family_member_id,
    fm.user_id as member_user_id,
    p.full_name as member_full_name,
    fm.role as member_role,
    rp.role as participant_role,
    rp.attendance_status,
    rp.checked_in_at,
    rp.checked_out_at
  FROM picnic_registrations pr
  LEFT JOIN registration_participants rp ON rp.registration_id = pr.id
  LEFT JOIN family_members fm ON fm.id = rp.family_member_id
  LEFT JOIN profiles p ON p.id = fm.user_id
  WHERE pr.picnic_id = p_picnic_id
  AND pr.family_id = p_family_id
  AND (
    has_role(p_user_id, 'SUPER_ADMIN')
    OR has_role(p_user_id, 'PICNIC_ADMIN')
    OR EXISTS (
      SELECT 1 FROM family_members fm2
      WHERE fm2.family_id = p_family_id
      AND fm2.user_id = p_user_id
    )
  )
  ORDER BY fm.display_order, p.full_name;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- Function to get all registrations for a picnic (admin view)
CREATE OR REPLACE FUNCTION get_picnic_registrations(
  p_picnic_id UUID,
  p_user_id UUID
) RETURNS TABLE (
  registration_id UUID,
  family_id UUID,
  family_name TEXT,
  registered_by UUID,
  registered_by_name TEXT,
  status registration_status,
  total_adults INTEGER,
  total_children INTEGER,
  dietary_notes TEXT,
  transport_needed BOOLEAN,
  special_requests TEXT,
  confirmed_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  cancellation_reason TEXT,
  created_at TIMESTAMPTZ,
  participant_count INTEGER,
  checked_in_count INTEGER,
  checked_out_count INTEGER
) AS $$
BEGIN
  -- Check admin permission
  IF NOT (
    has_role(p_user_id, 'SUPER_ADMIN')
    OR has_role(p_user_id, 'PICNIC_ADMIN')
    OR EXISTS (SELECT 1 FROM picnics WHERE id = p_picnic_id AND created_by = p_user_id)
  ) THEN
    RAISE EXCEPTION 'Not authorized to view all registrations';
  END IF;

  RETURN QUERY
  SELECT
    pr.id as registration_id,
    pr.family_id,
    f.name as family_name,
    pr.registered_by,
    reg_p.full_name as registered_by_name,
    pr.status,
    pr.total_adults,
    pr.total_children,
    pr.dietary_notes,
    pr.transport_needed,
    pr.special_requests,
    pr.confirmed_at,
    pr.cancelled_at,
    pr.cancellation_reason,
    pr.created_at,
    COUNT(rp.id) as participant_count,
    COUNT(rp.id) FILTER (WHERE rp.attendance_status = 'CHECKED_IN') as checked_in_count,
    COUNT(rp.id) FILTER (WHERE rp.attendance_status = 'CHECKED_OUT') as checked_out_count
  FROM picnic_registrations pr
  JOIN families f ON f.id = pr.family_id
  JOIN profiles reg_p ON reg_p.id = pr.registered_by
  LEFT JOIN registration_participants rp ON rp.registration_id = pr.id
  WHERE pr.picnic_id = p_picnic_id
  GROUP BY pr.id, f.name, reg_p.full_name
  ORDER BY pr.created_at DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- Function to get registration statistics for a picnic
CREATE OR REPLACE FUNCTION get_picnic_registration_stats(
  p_picnic_id UUID,
  p_user_id UUID
) RETURNS TABLE (
  total_registrations BIGINT,
  confirmed_registrations BIGINT,
  draft_registrations BIGINT,
  cancelled_registrations BIGINT,
  total_participants BIGINT,
  total_adults BIGINT,
  total_children BIGINT,
  checked_in_count BIGINT,
  checked_out_count BIGINT,
  not_checked_in_count BIGINT
) AS $$
BEGIN
  IF NOT (
    has_role(p_user_id, 'SUPER_ADMIN')
    OR has_role(p_user_id, 'PICNIC_ADMIN')
    OR EXISTS (SELECT 1 FROM picnics WHERE id = p_picnic_id AND created_by = p_user_id)
  ) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  RETURN QUERY
  SELECT
    COUNT(pr.id) as total_registrations,
    COUNT(pr.id) FILTER (WHERE pr.status = 'CONFIRMED') as confirmed_registrations,
    COUNT(pr.id) FILTER (WHERE pr.status = 'DRAFT') as draft_registrations,
    COUNT(pr.id) FILTER (WHERE pr.status = 'CANCELLED') as cancelled_registrations,
    COUNT(rp.id) as total_participants,
    COUNT(rp.id) FILTER (WHERE rp.role = 'ADULT') as total_adults,
    COUNT(rp.id) FILTER (WHERE rp.role = 'CHILD') as total_children,
    COUNT(rp.id) FILTER (WHERE rp.attendance_status = 'CHECKED_IN') as checked_in_count,
    COUNT(rp.id) FILTER (WHERE rp.attendance_status = 'CHECKED_OUT') as checked_out_count,
    COUNT(rp.id) FILTER (WHERE rp.attendance_status = 'NOT_CHECKED_IN') as not_checked_in_count
  FROM picnic_registrations pr
  LEFT JOIN registration_participants rp ON rp.registration_id = pr.id
  WHERE pr.picnic_id = p_picnic_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- Function to add participant to registration
CREATE OR REPLACE FUNCTION add_registration_participant(
  p_registration_id UUID,
  p_family_member_id UUID,
  p_user_id UUID
) RETURNS UUID AS $$
DECLARE
  v_participant_id UUID;
  v_role participant_role;
  v_registration_status registration_status;
  v_family_id UUID;
BEGIN
  SELECT pr.family_id, pr.status
  INTO v_family_id, v_registration_status
  FROM picnic_registrations pr
  WHERE pr.id = p_registration_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Registration not found';
  END IF;

  -- Check draft status
  IF v_registration_status != 'DRAFT' THEN
    RAISE EXCEPTION 'Can only add participants to draft registrations';
  END IF;

  -- Check permission
  IF NOT (
    has_role(p_user_id, 'SUPER_ADMIN')
    OR has_role(p_user_id, 'PICNIC_ADMIN')
    OR EXISTS (
      SELECT 1 FROM family_members fm
      WHERE fm.family_id = v_family_id
      AND fm.user_id = p_user_id
      AND fm.role IN ('HEAD', 'SPOUSE')
    )
  ) THEN
    RAISE EXCEPTION 'Not authorized to add participants';
  END IF;

  -- Validate family member belongs to the family
  IF NOT EXISTS (
    SELECT 1 FROM family_members
    WHERE id = p_family_member_id AND family_id = v_family_id
  ) THEN
    RAISE EXCEPTION 'Family member does not belong to this family';
  END IF;

  -- Check not already registered
  IF EXISTS (
    SELECT 1 FROM registration_participants
    WHERE registration_id = p_registration_id AND family_member_id = p_family_member_id
  ) THEN
    RAISE EXCEPTION 'Family member already registered';
  END IF;

  -- Determine role
  SELECT CASE WHEN role IN ('HEAD', 'SPOUSE') THEN 'ADULT' ELSE 'CHILD' END
  INTO v_role
  FROM family_members WHERE id = p_family_member_id;

  INSERT INTO registration_participants (registration_id, family_member_id, role)
  VALUES (p_registration_id, p_family_member_id, v_role)
  RETURNING id INTO v_participant_id;

  -- Update registration counts
  UPDATE picnic_registrations
  SET total_adults = (
    SELECT COUNT(*) FROM registration_participants rp
    JOIN family_members fm ON fm.id = rp.family_member_id
    WHERE rp.registration_id = p_registration_id
    AND fm.role IN ('HEAD', 'SPOUSE')
  ),
  total_children = (
    SELECT COUNT(*) FROM registration_participants rp
    JOIN family_members fm ON fm.id = rp.family_member_id
    WHERE rp.registration_id = p_registration_id
    AND fm.role IN ('CHILD', 'DEPENDENT')
  )
  WHERE id = p_registration_id;

  RETURN v_participant_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- Function to remove participant from registration
CREATE OR REPLACE FUNCTION remove_registration_participant(
  p_registration_id UUID,
  p_participant_id UUID,
  p_user_id UUID
) RETURNS VOID AS $$
DECLARE
  v_registration_status registration_status;
  v_family_id UUID;
BEGIN
  SELECT pr.family_id, pr.status
  INTO v_family_id, v_registration_status
  FROM picnic_registrations pr
  JOIN registration_participants rp ON rp.registration_id = pr.id
  WHERE pr.id = p_registration_id AND rp.id = p_participant_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Participant not found';
  END IF;

  -- Check draft status
  IF v_registration_status != 'DRAFT' THEN
    RAISE EXCEPTION 'Can only remove participants from draft registrations';
  END IF;

  -- Check permission
  IF NOT (
    has_role(p_user_id, 'SUPER_ADMIN')
    OR has_role(p_user_id, 'PICNIC_ADMIN')
    OR EXISTS (
      SELECT 1 FROM family_members fm
      WHERE fm.family_id = v_family_id
      AND fm.user_id = p_user_id
      AND fm.role IN ('HEAD', 'SPOUSE')
    )
  ) THEN
    RAISE EXCEPTION 'Not authorized to remove participants';
  END IF;

  DELETE FROM registration_participants WHERE id = p_participant_id;

  -- Update registration counts
  UPDATE picnic_registrations
  SET total_adults = (
    SELECT COUNT(*) FROM registration_participants rp
    JOIN family_members fm ON fm.id = rp.family_member_id
    WHERE rp.registration_id = p_registration_id
    AND fm.role IN ('HEAD', 'SPOUSE')
  ),
  total_children = (
    SELECT COUNT(*) FROM registration_participants rp
    JOIN family_members fm ON fm.id = rp.family_member_id
    WHERE rp.registration_id = p_registration_id
    AND fm.role IN ('CHILD', 'DEPENDENT')
  )
  WHERE id = p_registration_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION create_family_registration(UUID, UUID, UUID, INTEGER, INTEGER, TEXT, BOOLEAN, TEXT, UUID[]) TO authenticated;
GRANT EXECUTE ON FUNCTION confirm_registration(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION cancel_registration(UUID, UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION check_in_participant(UUID, UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION check_out_participant(UUID, UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION get_family_registration(UUID, UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION get_picnic_registrations(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION get_picnic_registration_stats(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION add_registration_participant(UUID, UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION remove_registration_participant(UUID, UUID, UUID) TO authenticated;