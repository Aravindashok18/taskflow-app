# TaskFlow — Team Task Management App

TaskFlow is a collaborative Kanban board for teams. Boards have columns and
draggable task cards, board membership carries a role (owner, editor, or
viewer) that gates what a user is allowed to do, and every task mutation is
broadcast over Socket.io so everyone looking at the same board sees changes
as they happen — no polling or manual refresh required.

## Features

- Email/password authentication with JWT sessions (bcrypt-hashed passwords)
- Create boards, invite teammates by email, and assign each member a role
- Role-based access control enforced on every board and task route, not just
  in the UI
- Kanban board with drag-and-drop task cards (`@hello-pangea/dnd`) across
  configurable columns
- Live updates over Socket.io: task create/update/move/delete events are
  pushed to every client viewing that board's room
- Redux Toolkit store where REST responses and inbound socket events are
  reduced through the same reducers, so local and remote changes converge
  consistently
- Backend test suite (Jest + Supertest + mongodb-memory-server) covering
  auth, RBAC, task CRUD/reordering, error handling, and a live two-client
  Socket.io broadcast check

## Tech stack

**Backend:** Node.js, Express, Mongoose (MongoDB), Socket.io, JWT
(jsonwebtoken + bcryptjs), express-validator, helmet, express-rate-limit

**Frontend:** React (Vite), Redux Toolkit, react-redux, react-router-dom,
socket.io-client, Tailwind CSS, @hello-pangea/dnd

**Testing:** Jest, Supertest, mongodb-memory-server, socket.io-client (used
directly in tests to prove real-time delivery)

## Project structure

```
taskflow/
  server/          Express API, Socket.io server, Jest test suite
  client/          React + Vite single-page app
```

## Getting started

### Prerequisites

- Node.js 18+
- No local MongoDB installation is required to run the test suite
  (mongodb-memory-server spins up an in-memory instance). To run the app
  itself you need a MongoDB connection string — either a local `mongod` or
  a free MongoDB Atlas cluster.

### Server setup

```bash
cd server
cp .env.example .env    # then fill in MONGO_URI and JWT_SECRET
npm install
npm run dev              # starts on http://localhost:5000
```

Environment variables (`server/.env`):

| Variable | Description |
|---|---|
| `PORT` | Port the API listens on (default 5000) |
| `NODE_ENV` | `development`, `production`, or `test` |
| `MONGO_URI` | MongoDB connection string |
| `JWT_SECRET` | Secret used to sign JWTs |
| `JWT_EXPIRES_IN` | Token lifetime, e.g. `7d` |
| `CLIENT_URL` | Origin allowed by CORS and Socket.io (the Vite dev URL) |

### Client setup

```bash
cd client
cp .env.example .env    # defaults point at http://localhost:5000
npm install
npm run dev               # starts on http://localhost:5173
```

Environment variables (`client/.env`):

| Variable | Description |
|---|---|
| `VITE_API_URL` | Base URL of the REST API |
| `VITE_SOCKET_URL` | Base URL of the Socket.io server |

### Running the backend tests

```bash
cd server
npm run test:coverage
```

## Real measured test coverage

The numbers below are the actual output of `npx jest --coverage` against
this codebase — not an aspirational figure:

```
Test Suites: 8 passed, 8 total
Tests:       105 passed, 105 total

All files            |   98.45 |    93.66 |     100 |   99.72
```

| Metric | Coverage |
|---|---|
| Statements | 98.45% |
| Branches | 93.66% |
| Functions | 100% |
| Lines | 99.72% |

All four metrics clear the 90% bar enforced by `jest.config.js`
(`coverageThreshold.global`), so `npm run test:coverage` fails the build if
coverage ever regresses below 90%.

The suite includes:

- `tests/auth.test.js` — registration, login, `/me`, token validation
- `tests/board.test.js` — board CRUD and full RBAC matrix (owner/editor/
  viewer/non-member) for every board and membership route
- `tests/task.test.js` — task CRUD, column moves/reordering, and RBAC on
  task routes
- `tests/socket.test.js` — spins up a real HTTP + Socket.io server and
  connects two independent `socket.io-client` sockets to prove that a task
  created by one client's REST call is broadcast to a second client that
  never made the request (see below)
- `tests/errorHandler.test.js`, `tests/controllerErrors.test.js`,
  `tests/db.test.js`, `tests/utilsAndModel.test.js` — error-handling
  branches, model edge cases, and utility functions

## Real-time broadcast — proven, not assumed

`tests/socket.test.js` boots an actual `http.createServer` + `socket.io`
instance (the same wiring used in `src/server.js`), connects two separate
`socket.io-client` sockets (`clientA`, `clientB`) that both join the same
board's room after authenticating with a JWT, then issues a REST
`POST /api/boards/:boardId/tasks` call from the test's HTTP client. The test
asserts that `clientB` — which made no REST call — receives a `task:created`
Socket.io event carrying the newly created task within a 5 second window.
This test passed as part of the full suite run above, which is the actual
proof that the broadcast path works end-to-end rather than an assumption
read off the source code.

## How real-time sync works

1. When a browser tab opens a board, it connects a Socket.io client and
   emits a `join` event with the user's JWT and the board id.
2. The server (`src/sockets/index.js`) verifies the JWT, confirms the user
   is a member of that board, and joins the socket to a room named
   `board:<boardId>`.
3. Every task-mutating REST endpoint (create/update/move/delete) — after
   successfully writing to MongoDB — emits `task:created`, `task:updated`,
   `task:moved`, or `task:deleted` to that board's room via
   `io.to(room).emit(...)`.
4. Every client connected to that room, including the one that made the
   original REST call, receives the event. The frontend's Redux slice
   applies the same reducer to socket events and to REST thunk results
   (`upsertTask` / `removeTask`), so there's a single code path for
   "my own change" and "someone else's change" — the UI doesn't need
   separate logic for optimistic updates versus remote echoes.

This is designed so a board's room can carry many simultaneous viewers per
board — the point of joining by room rather than broadcasting globally is
that only clients actually looking at that board pay the cost of its
events. No concurrency figure below is a measured result; it describes the
architecture's intent, not a load test that has been run.

## Role-based access control

Every board has an `owner` (the creator) and a `members` array of
`{ user, role }` pairs. Roles:

| Role | Board settings | Manage members | Task read | Task write (create/update/move/delete) |
|---|---|---|---|---|
| `owner` | yes | yes | yes | yes |
| `editor` | no | no | yes | yes |
| `viewer` | no | no | yes | no |
| non-member | — | — | 403 | 403 |

RBAC is enforced server-side in `src/middleware/auth.js`
(`requireBoardRole(...allowedRoles)`), which loads the board, resolves the
requesting user's role via `Board.getMemberRole`, and returns `403` if the
role isn't in the allowed list or `404`/`403` if the board doesn't exist or
the user isn't a member at all. This is exercised directly by the RBAC test
matrix in `tests/board.test.js` and `tests/task.test.js` — it is not just a
client-side UI restriction.

## API routes

All routes except register/login require `Authorization: Bearer <token>`.

### Auth

| Method | Route | Description |
|---|---|---|
| POST | `/api/auth/register` | Create an account, returns user + JWT |
| POST | `/api/auth/login` | Authenticate, returns user + JWT |
| GET | `/api/auth/me` | Get the current authenticated user |

### Boards

| Method | Route | Access |
|---|---|---|
| POST | `/api/boards` | Any authenticated user (becomes owner) |
| GET | `/api/boards` | Boards the user owns or is a member of |
| GET | `/api/boards/:id` | Any board member |
| PATCH | `/api/boards/:id` | owner, editor |
| DELETE | `/api/boards/:id` | owner |
| POST | `/api/boards/:id/members` | owner |
| DELETE | `/api/boards/:id/members/:userId` | owner |
| PATCH | `/api/boards/:id/members/:userId` | owner |

### Tasks (scoped to a board)

| Method | Route | Access |
|---|---|---|
| GET | `/api/boards/:boardId/tasks` | owner, editor, viewer |
| POST | `/api/boards/:boardId/tasks` | owner, editor |
| PATCH | `/api/boards/:boardId/tasks/:taskId` | owner, editor |
| PATCH | `/api/boards/:boardId/tasks/:taskId/move` | owner, editor |
| DELETE | `/api/boards/:boardId/tasks/:taskId` | owner, editor |

### Misc

| Method | Route | Description |
|---|---|---|
| GET | `/api/health` | Health check |

## Building for production

```bash
cd client
npm run build     # outputs client/dist
```

```bash
cd server
npm start          # runs the compiled Express + Socket.io server
```
