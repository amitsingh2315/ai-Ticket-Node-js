# Migration Checklist

## Install commands

```bash
# Backend
cd backend
npm install
copy .env.example .env
npx prisma generate
npx prisma migrate dev --name init
npm run seed
npm run dev

# Frontend
cd ../frontend
npm install
npm run dev
```

## SQLite → PostgreSQL data migration options

### Option A — clean cutover

Use when you only need the same application features, not historical data.

1. Create PostgreSQL database.
2. Run Prisma migrations.
3. Run `npm run seed`.
4. Start the Node backend.

### Option B — preserve legacy data

Use when you need existing SQLite tickets/employees/history.

1. Export SQLite tables from the old project.
2. Transform column names only if needed.
3. Insert rows into PostgreSQL in dependency order:
   - employees
   - tickets
   - feedback
   - ticket_notes
   - ticket_timeline
   - ticket_replies
   - notifications
4. Verify row counts and foreign keys.
5. Run a smoke test through login, ticket list, ticket detail, replies, analytics, and real-time updates.

## Feature parity checklist

- [x] AI ticket analysis
- [x] Auto ticket routing
- [x] Auto resolution
- [x] Employee assignment
- [x] Real-time chat/updates
- [x] Analytics dashboard
- [x] Ticket lifecycle management
- [x] Admin portal
- [x] JWT auth
- [x] Role-based access
- [x] Swagger docs
- [x] Render / Railway / Vercel deployment setup
