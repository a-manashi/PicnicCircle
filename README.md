# PicnicCircle

**PicnicCircle** is a family-focused picnic and event management platform that enables families to organize, register for, and manage attendance at community picnics. Built with a modular monolith architecture, it provides role-based access control for family members (Head, Spouse, Child, Dependent) and administrators (Super Admin, Picnic Admin).

## Features

- **Family Registration**: Multi-participant registration with waitlist management
- **Attendance Tracking**: Real-time check-in/check-out with timezone-aware timestamps
- **Role-Based Access Control**: Family roles (HEAD, SPOUSE, CHILD, DEPENDENT) + Admin roles (SUPER_ADMIN, PICNIC_ADMIN)
- **Audit Logging**: Comprehensive audit trail for all registration and attendance actions
- **Rate Limiting**: API and action-level rate limiting for security
- **Cross-Registration Prevention**: Prevents duplicate registrations across family members

## Technology Stack

| Layer | Technology |
|-------|------------|
| **Framework** | Next.js 15 (App Router, React Server Components) |
| **Language** | TypeScript (strict mode) |
| **Database** | Supabase (PostgreSQL) |
| **Auth** | Supabase Auth with RLS policies |
| **Validation** | Zod schemas |
| **Styling** | Tailwind CSS |
| **Testing** | Vitest |
| **Linting** | ESLint + Prettier |

## Project Structure

```
src/
├── app/                    # Next.js App Router pages & API routes
│   ├── (dashboard)/        # Dashboard layout group
│   │   ├── picnics/        # Picnic detail, registrations, attendance
│   │   └── registrations/  # Registration management
│   └── api/                # API route handlers
│       ├── registrations/
│       ├── registration-participants/
│       └── attendance/
├── components/             # React components
│   ├── picnics/            # Picnic-related components
│   ├── registrations/      # Registration & attendance components
│   └── ui/                 # Shared UI primitives
├── lib/                    # Shared utilities
│   ├── audit.ts            # Audit logging
│   ├── permissions.ts      # Permission helpers
│   ├── security/           # Rate limiting
│   └── supabase/           # Supabase client & types
└── modules/                # Feature modules (modular monolith)
    └── registrations/      # Registration domain
        ├── actions.ts      # Server Actions
        ├── permissions.ts  # Domain permissions
        ├── queries.ts      # Database queries
        ├── validations.ts  # Zod schemas
        └── types.ts        # TypeScript types

supabase/
└── migrations/             # Database migrations
    ├── 005_phase1b1_security_hardening.sql
    ├── 006_phase1b2_registration_attendance.sql
    └── 007_phase1b2_security_concurrency_hardening.sql
```

## Getting Started

### Prerequisites

- Node.js 20+
- pnpm (recommended) or npm/yarn
- Supabase CLI (for local development)
- A Supabase project (local or cloud)

### Installation

```bash
# Clone the repository
git clone https://github.com/a-manashi/PicnicCircle.git
cd PicnicCircle

# Install dependencies
pnpm install

# Set up environment variables
cp .env.example .env.local
# Edit .env.local with your Supabase credentials

# Start Supabase locally (optional)
supabase start

# Run database migrations
supabase db reset

# Start development server
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) to view the application.

### Environment Variables

| Variable | Description |
|----------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anonymous key |
| `SUPABASE_SERVICE_ROLE_KEY` | Service role key (server-only) |

## Available Scripts

```bash
pnpm dev          # Start development server
pnpm build        # Build for production
pnpm start        # Start production server
pnpm lint         # Run ESLint
pnpm test         # Run unit tests
pnpm test:watch   # Run tests in watch mode
```

## Database

The application uses Supabase (PostgreSQL) with Row Level Security (RLS). Key tables:

- `family_members` - Family member profiles with roles
- `picnics` - Picnic events
- `picnic_registrations` - Family registrations for picnics
- `registration_participants` - Individual participants in a registration
- `attendance_logs` - Check-in/check-out records

Run migrations:
```bash
supabase db reset    # Reset local DB and apply all migrations
supabase migration up  # Apply pending migrations
```

## Security

- All database functions use `SECURITY DEFINER` with `SET search_path = public, pg_temp` (CVE-2024-10737 prevention)
- RLS policies enforce family-based and admin-based access control
- Rate limiting on all mutating operations
- Comprehensive audit logging for compliance

## Testing

```bash
# Run all tests
pnpm test

# Run with coverage
pnpm test -- --coverage

# Watch mode
pnpm test:watch
```

## Deployment

### Vercel (Recommended)

1. Connect your GitHub repository to Vercel
2. Add environment variables in Vercel dashboard
3. Deploy

### Docker

```bash
docker build -t picniccircle .
docker run -p 3000:3000 --env-file .env.local picniccircle
```

## License

MIT License - see [LICENSE](LICENSE) for details.

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run tests and linting
5. Submit a pull request

---

*Built with Next.js 15, Supabase, and TypeScript*