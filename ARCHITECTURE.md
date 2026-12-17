# Picnic Circle - Architecture Documentation

## Overview
Picnic Circle is a private family and friends community application for organizing annual winter picnics. Built as a modular monolith using Next.js App Router with Supabase as the backend platform.

## Technology Stack

### Frontend
- **Framework**: Next.js 15+ (App Router)
- **Language**: TypeScript (strict mode)
- **Styling**: Tailwind CSS v4
- **UI Components**: shadcn/ui
- **Icons**: Lucide React
- **Forms**: React Hook Form + Zod validation

### Backend
- **Runtime**: Next.js Server Actions & Route Handlers
- **Database**: Supabase PostgreSQL
- **Authentication**: Supabase Auth
- **Storage**: Supabase Storage (private buckets with signed URLs)
- **PDF Generation**: @react-pdf/renderer (server-side)
- **Validation**: Zod

### Testing
- **Unit/Integration**: Vitest + React Testing Library
- **E2E**: Playwright
- **Database/RLS**: Vitest with Supabase test helpers

### Deployment
- **Frontend**: Vercel
- **Database/Auth/Storage**: Supabase
- **Source Control**: GitHub
- **CI/CD**: GitHub Actions

## Architecture Patterns

### Modular Monolith Structure
```
src/
├── app/                    # Next.js App Router pages
│   ├── (auth)/            # Auth route group
│   ├── (dashboard)/       # Protected dashboard routes
│   ├── admin/             # Admin-only routes
│   └── api/               # API route handlers
├── components/            # Shared UI components
│   ├── ui/               # shadcn/ui base components
│   ├── layout/           # Layout components (nav, sidebar, etc.)
│   ├── dashboard/        # Dashboard-specific components
│   ├── forms/            # Form components
│   ├── gallery/          # Gallery components
│   └── reports/          # Report components
├── modules/              # Domain modules (business logic)
│   ├── auth/             # Authentication & invitations
│   ├── members/          # Member management
│   ├── families/         # Family management
│   ├── picnics/          # Picnic management
│   ├── finance/          # Budget, contributions, expenses
│   ├── gallery/          # Photo gallery
│   ├── memories/         # Experiences & memories
│   ├── polls/            # Voting & polls
│   ├── notifications/    # Notifications & reminders
│   └── reports/          # PDF report generation
├── lib/                  # Shared utilities
│   ├── supabase/         # Supabase clients & helpers
│   ├── permissions/      # Authorization helpers
│   ├── validations/      # Zod schemas
│   ├── pdf/              # PDF generation utilities
│   ├── whatsapp/         # WhatsApp sharing utilities
│   └── utilities/        # General utilities
└── supabase/             # Database related
    ├── migrations/       # SQL migrations
    ├── functions/        # Postgres functions
    └── seed.sql          # Development seed data
```

### Data Flow
1. **Client Components** → Call Server Actions (mutations) or fetch from Server Components (queries)
2. **Server Actions** → Validate with Zod → Check permissions → Execute database operations
3. **Database** → Enforce RLS policies → Return data
4. **Server Components** → Fetch data directly (with RLS) → Render

### Security Architecture
- **Authentication**: Supabase Auth with invitation-only registration
- **Authorization**: 
  - Server-side: Permission checks in Server Actions
  - Database: Row Level Security (RLS) on all tables
- **Storage**: Private buckets, signed URLs for access
- **Audit**: All financial/admin actions logged

### Financial Precision
- All monetary values stored as integer **paise** (minor currency units)
- PostgreSQL `numeric` type for exact calculations
- No floating-point arithmetic for financial operations

## Key Design Decisions

### 1. Server Actions over API Routes
- Better TypeScript integration
- Automatic CSRF protection
- Simpler permission checking
- Direct database access without extra layer

### 2. RLS as Primary Authorization
- Database-enforced security
- Works even with direct database access
- Simplifies server code

### 3. Modular Domain Structure
- Clear separation of concerns
- Easy to locate related code
- Supports team development

### 4. No Public Registration
- Invitation tokens with expiry
- One-time use tokens
- Admin-controlled onboarding

### 5. PWA Support
- Service worker for offline capability
- Installable on mobile devices
- Background sync for uploads

## Environment Configuration

### Required Environment Variables
```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=  # Server-only, never in client

# App
NEXT_PUBLIC_APP_URL=
NEXT_PUBLIC_APP_NAME="Picnic Circle"

# Optional: Email (for notifications)
SMTP_HOST=
SMTP_PORT=
SMTP_USER=
SMTP_PASSWORD=
EMAIL_FROM=

# Optional: Analytics
NEXT_PUBLIC_ANALYTICS_ID=
```

### Supabase Configuration
- Enable Row Level Security on all tables
- Create storage buckets: `avatars`, `venue-photos`, `album-photos`, `receipts`, `documents`
- Configure email templates for auth
- Set up database webhooks for notifications (if needed)

## Deployment Architecture

### Vercel (Frontend)
- Next.js App Router optimized build
- Edge middleware for auth checks
- Environment variables configured in Vercel dashboard
- Preview deployments for PRs

### Supabase (Backend)
- PostgreSQL database with migrations
- Auth with custom email templates
- Storage with RLS policies
- Realtime subscriptions (optional, for live updates)
- Database backups enabled

### GitHub Actions CI/CD
```yaml
# On PR
- lint (ESLint)
- typecheck (tsc --noEmit)
- unit tests (vitest)
- integration tests (vitest)
- build (next build)

# On merge to main
- Deploy to Vercel preview
- Run E2E tests against preview
- Manual approval for production
```

## Scalability Considerations
- Modular monolith can be split if needed
- Supabase handles connection pooling
- Vercel Edge Functions for global distribution
- Supabase Storage CDN for images
- Database indexes on query patterns

## Future Extensibility Points
- WhatsApp Business API integration
- Payment gateway integration (Razorpay, Stripe)
- Real-time features (Supabase Realtime)
- Email/SMS notifications (SendGrid, Twilio)
- Advanced analytics dashboard
- Multi-language support (i18n)