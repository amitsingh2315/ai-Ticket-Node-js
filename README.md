# AI Ticketing System — Node.js Migration

This folder is the production-oriented migration of the original FastAPI project in `../ai-ticketing-system`.

## Target stack

- Backend: Node.js + Express.js
- Database: PostgreSQL + Prisma
- Frontend: React 18 + TailwindCSS + Recharts
- Real-time: Socket.io
- Authentication: JWT + role-based access
- AI: Groq API with mock fallback when no key is configured

## Quick start

### 1. Backend

```bash
cd backend
npm install
copy .env.example .env
# edit DATABASE_URL, JWT_SECRET, GROQ_API_KEY if available
npx prisma generate
npx prisma migrate dev --name init
npm run seed
npm run dev
```

Backend runs at `http://localhost:5000` and API docs at `http://localhost:5000/docs`.

### 2. Frontend

```bash
cd ../frontend
npm install
npm run dev
```

Frontend runs at `http://localhost:3000`.

### Demo logins

- Admin: `admin@company.com / admin123`
- User: `user@company.com / user123`

## Production folder structure

```text
ai-ticketing-node/
├── backend/
│   ├── prisma/schema.prisma
│   ├── src/
│   │   ├── config/database.js
│   │   ├── controllers/
│   │   ├── docs/swagger.yaml
│   │   ├── middleware/auth.js
│   │   ├── models/serializers.js
│   │   ├── prisma/seed.js
│   │   ├── routes/
│   │   ├── services/
│   │   └── server.js
│   ├── railway.json
│   └── .env.example
├── frontend/
│   ├── src/
│   ├── vercel.json
│   └── vite.config.js
└── render.yaml
```

## Old Python file → new Node.js file mapping

| Original FastAPI project | Migrated Node.js project |
| --- | --- |
| `backend/main.py` | `backend/src/server.js` |
| `backend/database.py` | `backend/src/config/database.js` |
| `backend/models.py` | `backend/prisma/schema.prisma` |
| `backend/schemas.py` | `backend/src/models/serializers.js` + controller validation |
| `backend/routers/tickets.py` | `backend/src/routes/tickets.js` + `backend/src/controllers/ticketController.js` |
| `backend/routers/employees.py` | `backend/src/routes/employees.js` + `backend/src/controllers/employeeController.js` |
| `backend/routers/analytics.py` | `backend/src/routes/analytics.js` + `backend/src/controllers/analyticsController.js` |
| `backend/ai_service.py` | `backend/src/services/aiService.js` |
| `backend/routing_engine.py` | `backend/src/services/routingEngine.js` |
| `backend/assignee_engine.py` | `backend/src/services/assigneeEngine.js` |
| `backend/seed_data.py` | `backend/src/prisma/seed.js` |
| FastAPI WebSocket manager | Socket.io in `backend/src/server.js` |
| None | `backend/src/routes/auth.js` + `backend/src/middleware/auth.js` |

## Migration decisions

1. **PostgreSQL + Prisma** were chosen over MySQL + Sequelize because Prisma gives a cleaner migration path, strong schema visibility, and easy deployment on Render/Railway.
2. The React UI was intentionally kept close to the original project. To avoid a hidden frontend rewrite, the Express API preserves the old FastAPI response contract (`created_at`, `assignee_name`, `is_employee_reply`, etc.) through serializers.
3. JWT authentication was added without removing existing features:
   - standard users can only access their own tickets
   - admins can manage all tickets, employees, and analytics
   - Socket.io now also requires a valid JWT
4. Groq AI behavior, routing logic, auto-resolution, assignment scoring, escalation, replies, and analytics were preserved from the Python version.

## Deployment

### Render

Use the root `render.yaml`. It provisions:

- Express backend service
- React static frontend service
- managed PostgreSQL database

### Railway

Deploy the `backend` directory with `backend/railway.json`, then set:

- `DATABASE_URL`
- `JWT_SECRET`
- `GROQ_API_KEY`
- `FRONTEND_URL`

### Vercel

Deploy the `frontend` directory. Set:

- `VITE_API_URL=https://your-backend-domain`

`frontend/vercel.json` handles SPA route rewrites.

## Migration steps from the original project

1. Freeze the original FastAPI API surface and data model.
2. Recreate the schema in Prisma (`backend/prisma/schema.prisma`).
3. Convert business services one-for-one:
   - AI service
   - routing engine
   - assignee engine
4. Convert routers into Express routes + controllers.
5. Replace WebSockets with Socket.io rooms/events.
6. Add JWT auth and role checks.
7. Preserve the frontend API contract with serializers.
8. Move from SQLite to PostgreSQL:
   - create the new database
   - run Prisma migrations
   - seed reference data
   - optionally export/import legacy rows if you need production history
9. Deploy backend, frontend, and managed database.

## Notes for learning

- The comments in the code intentionally explain the FastAPI → Express equivalents.
- Prisma model names are camelCase in JavaScript, but serializers expose snake_case to keep the old UI working.
- In production, always replace the demo `JWT_SECRET` and demo passwords.
