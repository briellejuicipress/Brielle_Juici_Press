# BRIELLE JUICI PRESS

Next.js App Router storefront and admin application for BRIELLE JUICI PRESS, built with React 19, TypeScript, Tailwind CSS v4, shadcn/ui, Zustand, Supabase, direct MTN Mobile Money Collections and Recharts.

## Quick start

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`. Fill `.env.local` with Supabase and MTN Mobile Money sandbox credentials before using authentication or online checkout. See [ENVIRONMENT_SETUP.md](docs/ENVIRONMENT_SETUP.md).

## Common commands

```bash
npm test
npm run lint
npm run build
npm run db:verify
npm run commerce:verify
```

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Environment setup](docs/ENVIRONMENT_SETUP.md)
- [Database migrations](docs/DATABASE_MIGRATIONS.md)
- [Authentication](docs/AUTHENTICATION.md)
- [Security](docs/SECURITY.md)
- [Payment integration](docs/PAYMENT_INTEGRATION.md)
- [Backup and recovery](docs/BACKUP_AND_RECOVERY.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Monitoring](docs/MONITORING.md)
- [Testing](docs/TESTING.md)
- [Incident response](docs/INCIDENT_RESPONSE.md)
- [Production readiness report](docs/PRODUCTION_READINESS_REPORT.md)
- [Issue register](docs/ISSUE_REGISTER.md)

Production release is **conditional**; see the readiness report for current blockers.
