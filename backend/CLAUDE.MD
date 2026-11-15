# Backend (`backend/`)

Node 18 + Express 4 + Socket.IO 4 + Mongoose 8 (MongoDB 6). ESM JavaScript (`"type": "module"`) that imports TypeScript models (`models/*.ts`) through `tsx`; there is no build step and no typecheck for the backend. Auth: JWT (HS256, 7 days) + bcryptjs (cost 12); mail via nodemailer; `express-rate-limit` on `/auth`.

## Commands

Run from `backend/`:

- `npm i`, then `npm start` (`node --import tsx server.js`). No watch mode, restart manually.
- Needs MongoDB at `MONGODB_URI` (default `mongodb://localhost:27017/kanban`). The server listens even when Mongo is down and retries the connection every 2 seconds.
- Env: `JWT_SECRET` is required (32+ chars, `auth/tokens.js` throws on import without it). Optional: `PORT` (3001), `ADMIN_EMAIL` (becomes `ADMIN` after email verification), `SMTP_URL` (without it verification links are printed to the log), `MAIL_FROM`, `APP_URL`.
- Docker: `docker-compose up --build` from the repo root (the compose file refuses to start without `JWT_SECRET`). The image is `node:18-alpine` with `npm ci --omit=dev`.
- No test runner and no linter. Check changes by running the server and hitting endpoints.

## Structure

- `server.js` creates Express + Socket.IO, mounts routers, the central error handler, the socket auth middleware and all socket handlers, and seeds the columns (To Do, In Progress, Done) on first start.
- `routes/` REST: `cards.js` (`/boards`, `/cards`), `comments.js` (also exports `addComment`, `removeComment`, `canEdit`, `assertCanComment`, `cleanText` shared with socket handlers), `reports.js`. Mounted under both `/` and `/api`.
- `auth/` register, login, verify, resend, me (`/auth/*`), `tokens.js`, `mailer.js`, `validate.js`. `users/` profile and bans. `moderation/` hide and restore comments (admin).
- `middleware/` `auth.js` (`authenticate`, `requireRole`, `hasRole`, `userFromToken`), `db.js` (`requireDb`, `dbReady`), `rateLimit.js`.
- `models/` Card, Column, Comment, Report, User. Each exposes string `id` and drops `_id` through a `toJSON` transform (User also hides `passwordHash` and verification fields).

## Architecture rules

- **Server is the source of truth.** Clients send an intent (REST or socket), the server validates and writes to Mongo, then `io.emit`s the result to every client, including the sender. Exceptions: `typing` uses `socket.broadcast` and is never stored; report events go only to `io.to('admins')`.
- **Socket events** `cardMoved`, `cardUpdated`, `commentAdded`, `commentUpdated`, `commentDeleted`, `typing` go client to server and are re-emitted under the same names. Card create/delete are REST (`POST /cards`, `DELETE /cards/:id`) and broadcast as `cardCreated`/`cardDeleted`. `GET /boards` returns `{ columns, cards, comments }` (hidden comments excluded).
- **New socket handlers** must be wrapped in `handler(socket, minRole, fn)`. It re-checks role and ban on every event, drops events while the DB is down, and reports failures to the sender through an `error` event. Do not register a bare `socket.on`, except for ephemeral events like `typing`.
- **Socket auth.** The handshake needs a valid JWT in `auth.token` of a non-banned user. Each socket joins `user:<id>` (used to disconnect a banned user with `io.in(...).disconnectSockets(true)`) and ADMINs also join `admins`.
- **Roles.** `UNVERIFIED < VERIFIED < ADMIN`. Routes use `authenticate` then `requireRole(min)`. Card changes and comment writes need `VERIFIED`; reports and profile need only a signed-in user; users, moderation and resolving reports need `ADMIN`. Authors or ADMIN may edit or delete a comment (`canEdit`).
- **Bans.** `banned` is a permanent ban (login closed, sockets dropped). `bannedUntil` is a temporary mute: only comment writes fail, through `assertCanComment` (403). ADMINs cannot be banned and nobody can ban themselves.
- **Error mapping** (central handler in `server.js`): body parse, `ValidationError` and `CastError` give 400; Mongo connectivity errors give 503; anything else logs and gives 500. Routes pass errors on with `next(e)` inside `try/catch`. Every route returns 503 while Mongo is disconnected (`requireDb`); socket handlers emit `error` instead.
- **Reports.** One report per user per comment (unique index, duplicate gives 409). A report keeps a `commentSnapshot`, so it stays readable after the comment changes. Resolving with `deleteComment` settles all pending reports for that comment. Resolving twice gives 409.
- **Mutation order.** `cardMoved` pulls the id from the old column's `cardIds`, `$addToSet`s it to the new one, then saves `card.columnId`; keep `columns[].cardIds` and `cards[].columnId` consistent. Deleting a card also deletes its comments and pulls it from every column.

## Input rules

- Always check `mongoose.isValidObjectId` before querying by id from a client.
- `cardUpdated` (socket) and `PUT /cards/:id` whitelist `title` and `description`, so clients cannot change `id` or `columnId` through them. Keep the whitelist when adding fields.
- Strings are trimmed and length-capped by the schemas (comment text 1-500, report details 300, ban reason 200, name 2-50) and by `cleanText` / `str` helpers. JSON bodies are limited to 10kb.
- Never return `passwordHash` or token hashes; use `.select('+passwordHash')` only where needed. Login compares against a dummy hash for unknown emails to equalize timing; keep that.
- CORS is open (`origin: '*'`) for both Express and Socket.IO.
- User-facing error messages in newer routes (reports, comments) are in Russian; keep the language of the file you edit.
