# Picnic Circle - Security Documentation

## Security Overview
This document outlines the security architecture, controls, and practices for Picnic Circle. Security is a mandatory acceptance criterion - all features must pass security review before deployment.

## Threat Model

### Assets to Protect
1. **Member PII**: Names, emails, phone numbers, professions, family details
2. **Children's Data**: Names, birth dates (highly sensitive)
3. **Financial Records**: Contributions, expenses, payment methods, reference numbers
4. **Private Photos**: Family photos, venue photos, receipts
5. **Authentication Credentials**: Invitation tokens, session tokens
6. **Administrative Actions**: Audit logs, role assignments

### Threat Actors
1. **Unauthenticated Users**: No access to any private data
2. **Authenticated Members**: Access only to their own data + permitted group data
3. **Picnic Admins**: Elevated access within their domain
4. **Super Admins**: Full system access
5. **Malicious Insiders**: Compromised accounts, privilege escalation attempts
6. **External Attackers**: SQL injection, XSS, CSRF, IDOR, broken access control

### Trust Boundaries
```
┌─────────────────────────────────────────────────────────────┐
│                    Supabase Platform                         │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐  │
│  │   Auth      │  │  Database   │  │    Storage          │  │
│  │  (JWT)      │  │  (RLS)      │  │  (Signed URLs)      │  │
│  └─────────────┘  └─────────────┘  └─────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
                              ▲
                              │ Server Actions (Trusted)
        ┌─────────────────────┼─────────────────────┐
        ▼                     ▼                     ▼
┌───────────────┐    ┌───────────────┐    ┌───────────────┐
│  Client A     │    │  Client B     │    │  Client C     │
│  (Member)     │    │  (Admin)      │    │  (Attacker)   │
└───────────────┘    └───────────────┘    └───────────────┘
```

## Authentication Security

### Invitation-Only Registration
- **No public signup** - Accounts require a valid invitation token
- **Secure tokens**: `crypto.randomBytes(32)` hex tokens generated server-side
- **Hashed at rest**: Only SHA-256 `token_hash` is stored; raw token returned once for delivery
- **Atomic claim**: `claim_invitation_by_token_hash` prevents double-accept races
- **Token expiry**: 7 days default
- **One-time use**: Status flips to `ACCEPTED`; resend rotates hash for PENDING/EXPIRED only
- **Revocation**: Admins can revoke pending invitations
- **Rate limiting**: Shared Postgres `check_rate_limit` RPC on auth + invitation endpoints

### SUPER_ADMIN Bootstrap
- **Endpoint**: `POST /api/admin/bootstrap-super-admin` (authenticated + `x-bootstrap-secret`)
- **Secret**: `BOOTSTRAP_SUPER_ADMIN_SECRET` (min 32 chars); remove/rotate after success
- **Single-use lock**: `app_bootstrap_state.super_admin_bootstrapped_at`
- **No self-promotion**: Ordinary profile/API updates cannot set platform roles
- **Audit**: Bootstrap writes via `log_audit_event`
- Details: `PHASE_1A_REMEDIATION_REPORT.md`

### Session Management
- **Supabase Auth**: JWT-based with automatic refresh
- **Session lifetime**: 24 hours access token, 30 days refresh token
- **Secure cookies**: HttpOnly, Secure, SameSite=Lax
- **Logout**: Server-side session invalidation
- **Concurrent sessions**: Limited to 5 per user

### Password Security
- **Supabase managed**: bcrypt with cost factor 10+
- **Password reset**: Secure email tokens, 1-hour expiry
- **No password exposure**: Never logged, never in client code

### MFA (Future)
- TOTP support via Supabase Auth
- Optional for members, required for admins

## Authorization Security

### Role-Based Access Control (RBAC)
Three roles with strictly defined permissions:

| Permission | Member | Picnic Admin | Super Admin |
|------------|--------|--------------|-------------|
| View own profile | ✓ | ✓ | ✓ |
| Edit own profile | ✓ | ✓ | ✓ |
| View family (own) | ✓ | ✓ | ✓ |
| Edit family (own) | ✓ | ✓ | ✓ |
| View other families | ✗ | ✓ | ✓ |
| Manage all families | ✗ | ✗ | ✓ |
| Create picnics | ✗ | ✓ | ✓ |
| Manage picnics | ✗ | ✓ | ✓ |
| Record contributions | ✗ | ✓ | ✓ |
| Record expenses | ✗ | ✓ | ✓ |
| View all financials | ✗ | ✓ | ✓ |
| Manage members | ✗ | ✗ | ✓ |
| Manage admins | ✗ | ✗ | ✓ |
| System settings | ✗ | ✗ | ✓ |
| Audit logs | ✗ | ✗ | ✓ |

### Server-Side Authorization
**Every Server Action** must:
1. Verify authentication (`supabase.auth.getUser()`)
2. Check role permission for the action
3. Verify resource ownership (for member-scoped actions)
4. Execute only after all checks pass

```typescript
// Pattern for all Server Actions
export async function someAction(input: InputSchema) {
  const supabase = await createServerClient();
  
  // 1. Authentication
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) throw new Error('Unauthorized');
  
  // 2. Authorization
  const { data: role } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', user.id)
    .single();
  
  if (!hasPermission(role?.role, 'required_permission')) {
    throw new Error('Forbidden');
  }
  
  // 3. Resource ownership (if applicable)
  const { data: resource } = await supabase
    .from('resources')
    .select('owner_id')
    .eq('id', input.resourceId)
    .single();
  
  if (resource?.owner_id !== user.id && !isAdmin(role?.role)) {
    throw new Error('Forbidden');
  }
  
  // 4. Execute
  return await performAction(input);
}
```

### Database-Level Authorization (RLS)
**Row Level Security is the primary authorization layer** - UI hiding is not sufficient.

#### RLS Policy Principles
1. **Default deny** - No access unless explicitly granted
2. **Least privilege** - Minimum permissions for each role
3. **Defense in depth** - Server checks + RLS + Storage policies
4. **Test thoroughly** - Automated tests for each policy

#### Critical RLS Policies

**Financial Data** (contributions, expenses, budgets):
```sql
-- Members see ONLY their own contributions
CREATE POLICY "member_own_contributions" ON contributions
  FOR SELECT USING (member_id = auth.uid());

-- Admins see all contributions
CREATE POLICY "admin_all_contributions" ON contributions
  FOR ALL USING (is_admin(auth.uid()));
```

**Family Data**:
```sql
-- Primary member manages family
CREATE POLICY "primary_member_family" ON families
  FOR ALL USING (primary_member_id = auth.uid());

-- Linked family members can view
CREATE POLICY "family_member_view" ON families
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM family_members 
      WHERE family_id = families.id AND profile_id = auth.uid()
    )
  );
```

**Photos/Albums**:
```sql
-- Album members can view photos in their picnic's albums
CREATE POLICY "album_member_view" ON photos
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM albums a
      JOIN picnic_registrations pr ON pr.picnic_id = a.picnic_id
      WHERE a.id = photos.album_id 
      AND pr.family_id IN (
        SELECT family_id FROM family_members WHERE profile_id = auth.uid()
      )
    )
  );
```

**Polls/Votes**:
```sql
-- Database-enforced uniqueness prevents duplicate votes
CREATE POLICY "vote_insert" ON poll_votes
  FOR INSERT WITH CHECK (voter_id = auth.uid());

-- Users can only see their own votes (unless admin)
CREATE POLICY "vote_select_own" ON poll_votes
  FOR SELECT USING (voter_id = auth.uid() OR is_admin(auth.uid()));
```

## Data Protection

### Encryption
- **In transit**: TLS 1.3 (enforced by Vercel/Supabase)
- **At rest**: Supabase managed encryption (AES-256)
- **Application-level**: No additional encryption needed for standard fields
- **Secrets**: Never in code, only in environment variables

### PII Handling
- **Minimization**: Only collect required data
- **Children's data**: Birth date (month/day only), no full names in public views
- **Profile photos**: Optional, stored in private bucket
- **Phone numbers**: Not displayed publicly, only for admin contact

### Financial Data
- **Storage**: PostgreSQL `numeric(12,2)` - exact decimal, no float
- **Units**: Rupees with 2 decimal places (paise precision)
- **Audit trail**: Every financial change logged with actor, old/new values
- **No deletion**: Reversals/corrections only, maintain full history

### File Storage Security
- **Private buckets only**: `avatars`, `venue-photos`, `album-photos`, `receipts`, `documents`
- **Signed URLs**: Time-limited (1 hour default), single-use where possible
- **Validation**: 
  - File type: Images only (jpeg, png, webp, heic)
  - Size limit: 10MB photos, 5MB documents
  - Malware scanning: Supabase built-in (future enhancement)
- **Access control**: RLS on storage.objects via policies

## Input Validation & Sanitization

### Zod Validation (All Inputs)
```typescript
// Example: Contribution input validation
const contributionInputSchema = z.object({
  picnicId: z.string().uuid(),
  memberId: z.string().uuid(),
  amount: z.number().positive().max(1000000), // Max 10 lakh
  paymentDate: z.string().date(),
  paymentMethod: z.enum(['cash', 'upi', 'bank_transfer', 'other']),
  referenceNumber: z.string().max(100).optional(),
  notes: z.string().max(500).optional(),
});

// All Server Actions use validated schemas
export async function recordContribution(input: unknown) {
  const validated = contributionInputSchema.parse(input);
  // ... proceed with validated data
}
```

### SQL Injection Prevention
- **Parameterized queries only** - Supabase client uses prepared statements
- **No raw SQL** with user input concatenation
- **ORM/Query builder** for all database operations

### XSS Prevention
- **React auto-escaping** - Default protection
- **No dangerouslySetInnerHTML** unless absolutely necessary (sanitized with DOMPurify)
- **Content Security Policy** - Configured in Next.js headers

### CSRF Protection
- **Next.js Server Actions** - Built-in CSRF protection via encrypted tokens
- **SameSite cookies** - Lax for auth, Strict for sensitive operations

## Audit Logging

### Events Logged
All security-relevant actions:
- Authentication: login, logout, password reset, invitation acceptance
- Authorization: role changes, permission modifications
- Financial: contribution recorded/reversed, expense created/updated
- Administrative: member invited/suspended/removed, picnic created
- Data access: report generation, bulk exports
- File operations: upload, download, delete

### Audit Log Structure
```sql
CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES profiles(id),
  action TEXT NOT NULL, -- 'contribution.recorded', 'member.invited'
  entity_type TEXT NOT NULL, -- 'contribution', 'member', 'picnic'
  entity_id UUID,
  old_values JSONB,
  new_values JSONB,
  metadata JSONB, -- ip, user_agent, request_id
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

### Retention
- **Minimum**: 7 years (financial audit requirement)
- **Access**: Super Admin only
- **Export**: Available for compliance

## Rate Limiting & Abuse Prevention

### Authentication Endpoints
- **Login attempts**: 5 per 15 minutes per IP
- **Password reset**: 3 per hour per email
- **Invitation sending**: 10 per hour per admin
- **Token validation**: 20 per minute per IP

### API/Server Actions
- **General**: 100 requests per minute per user
- **File upload**: 10 per minute per user
- **Financial actions**: 20 per minute per admin

### Implementation
- **Vercel Edge Middleware** for global rate limiting
- **Supabase Auth** built-in rate limiting
- **Custom** for Server Actions via in-memory store (Redis in production)

## Secure Configuration

### Environment Variables
```env
# Client-safe (prefixed with NEXT_PUBLIC_)
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
NEXT_PUBLIC_APP_URL=

# Server-only (NEVER in client bundle)
SUPABASE_SERVICE_ROLE_KEY=      # Admin database access
SMTP_PASSWORD=                  # Email credentials
ANALYTICS_SECRET=               # Analytics keys
```

### Supabase Configuration
- **RLS enabled** on all tables
- **Service role key** only in server environment
- **JWT expiry**: 1 hour access, 30 days refresh
- **Email confirm**: Required for production
- **Password strength**: Min 8 chars, complexity requirements
- **Session timeout**: 24 hours inactivity

### Vercel Configuration
- **Environment variables** set in dashboard (not in repo)
- **Preview deployments** isolated from production
- **Edge middleware** for auth checks
- **Security headers** via `next.config.js`

## Security Testing

### Automated Tests
```typescript
// RLS Policy Tests
describe('RLS Policies', () => {
  test('member cannot view other member contributions', async () => {
    const memberClient = createClient(memberToken);
    const { data, error } = await memberClient
      .from('contributions')
      .select('*')
      .eq('member_id', otherMemberId);
    
    expect(data).toHaveLength(0);
    // RLS returns empty, not error
  });
  
  test('admin can view all contributions', async () => {
    const adminClient = createClient(adminToken);
    const { data } = await adminClient
      .from('contributions')
      .select('*');
    
    expect(data.length).toBeGreaterThan(0);
  });
});

// Authorization Tests
describe('Authorization', () => {
  test('member cannot access admin actions', async () => {
    await expect(recordContribution(memberInput))
      .rejects.toThrow('Forbidden');
  });
});
```

### Manual Security Checklist (Per Release)
- [ ] All Server Actions have auth + authorization checks
- [ ] All tables have RLS enabled with appropriate policies
- [ ] No service role key in client bundle (`grep -r SUPABASE_SERVICE_ROLE_KEY . --include="*.ts" --include="*.tsx"`)
- [ ] No console.log of sensitive data
- [ ] File upload validation tested (type, size, malicious content)
- [ ] SQL injection attempts blocked
- [ ] XSS payloads sanitized
- [ ] CSRF tokens validated
- [ ] Rate limiting functional
- [ ] Audit logs generated for sensitive actions
- [ ] Signed URLs expire correctly
- [ ] Password reset flow secure
- [ ] Invitation tokens single-use
- [ ] Role escalation prevented

## Incident Response

### Security Incident Classification
| Severity | Examples | Response Time |
|----------|----------|---------------|
| Critical | Data breach, RLS bypass, auth bypass | < 1 hour |
| High | XSS in user content, IDOR, privilege escalation | < 4 hours |
| Medium | Info disclosure, weak rate limiting | < 24 hours |
| Low | Missing security headers, minor config issues | < 1 week |

### Response Procedure
1. **Detect** - Monitoring alerts, user reports, pen test findings
2. **Contain** - Disable affected feature, revoke compromised tokens
3. **Assess** - Determine scope, affected data, root cause
4. **Remediate** - Fix vulnerability, deploy patch
5. **Notify** - Affected users, authorities (if required)
6. **Review** - Post-incident analysis, update defenses

### Contact
- **Security issues**: security@picniccircle.app (configured)
- **Supabase**: Via dashboard support
- **Vercel**: Via dashboard support

## Compliance Considerations

### Indian Context (IT Act 2000, DPDP Act 2023)
- **Data localization**: Supabase Mumbai region
- **Consent**: Explicit for data processing
- **Right to access**: Member data export feature
- **Right to erasure**: Account deletion with data purge
- **Data minimization**: Only necessary fields collected
- **Breach notification**: 72-hour requirement

### Financial Records
- **Retention**: 8 years (Income Tax Act)
- **Audit trail**: Immutable logs
- **Access control**: Role-based, logged

## Security Maintenance

### Regular Tasks
- **Weekly**: Dependency updates (`npm audit`, `dependabot`)
- **Monthly**: RLS policy review, audit log review
- **Quarterly**: Penetration testing, access review
- **Annually**: Full security architecture review

### Dependency Management
- **Automated**: Dependabot PRs for security updates
- **Manual**: Major version updates with testing
- **Policy**: No known vulnerabilities in production

### Monitoring
- **Auth anomalies**: Failed logins, unusual locations
- **Authorization failures**: RLS denials, 403 errors
- **Data access patterns**: Bulk exports, unusual queries
- **Performance**: Slow queries indicating potential abuse

## Secure Development Practices

### Code Review Requirements
- All PRs require review
- Security-focused review for:
  - New Server Actions
  - Database schema changes
  - RLS policy changes
  - File handling code
  - Authentication/authorization changes

### Secrets Management
- **Never commit secrets** - Pre-commit hooks (`git-secrets`, `truffleHog`)
- **Local development**: `.env.local` (gitignored)
- **Production**: Vercel/Supabase dashboard only
- **Rotation**: Quarterly for service keys

### Security Training
- OWASP Top 10 awareness
- Secure coding practices
- Incident response drills

## Future Security Enhancements

### Planned
- [ ] MFA for all admin accounts
- [ ] Advanced threat detection (Supabase Advisor)
- [ ] Automated security scanning in CI/CD
- [ ] Client-side encryption for ultra-sensitive fields
- [ ] Zero-trust network architecture
- [ ] Security headers CSP reporting endpoint
- [ ] Bug bounty program

### Monitoring Improvements
- [ ] SIEM integration
- [ ] Real-time alerting on auth anomalies
- [ ] Automated RLS policy testing in CI
- [ ] Dependency vulnerability scanning in pipeline

## Security Verification Checklist (MVP)

Before production deployment, verify:

### Authentication
- [ ] Invitation-only registration works
- [ ] Expired invitations rejected
- [ ] Used invitations rejected
- [ ] Revoked invitations rejected
- [ ] Password reset secure
- [ ] Session handling correct
- [ ] Account suspension enforced

### Authorization
- [ ] Member cannot access admin pages/actions
- [ ] Member cannot edit other profiles
- [ ] Member cannot view other financial records
- [ ] Admin cannot promote to Super Admin
- [ ] Super Admin can manage all
- [ ] RLS policies tested for all tables

### Data Protection
- [ ] Financial calculations use exact numeric types
- [ ] No floating-point for money
- [ ] Private storage buckets configured
- [ ] Signed URLs expire and work correctly
- [ ] Children's data not exposed publicly
- [ ] Audit logs generated for all financial actions

### Input Validation
- [ ] All Server Actions use Zod schemas
- [ ] File upload validation (type, size)
- [ ] SQL injection prevented
- [ ] XSS prevented
- [ ] CSRF protected

### Infrastructure
- [ ] Service role key not in client bundle
- [ ] Environment variables properly separated
- [ ] HTTPS enforced
- [ ] Security headers configured
- [ ] Rate limiting active
- [ ] Monitoring/alerting configured

### Testing
- [ ] Unit tests pass
- [ ] Integration tests pass
- [ ] RLS policy tests pass
- [ ] E2E tests pass
- [ ] Security test cases pass
- [ ] Penetration test completed (or scheduled)

---

**Document Version**: 1.0
**Last Updated**: 2026-12-16
**Review Cycle**: Quarterly or on major changes