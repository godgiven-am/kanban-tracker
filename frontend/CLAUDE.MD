# Frontend (`frontend/`)

React 18 + TypeScript (strict) + Redux Toolkit, Vite 5 dev server on port 3000. UI: shadcn-style components (Radix UI primitives + Tailwind 3 + `class-variance-authority`/`clsx`/`tailwind-merge`), drag and drop via `@dnd-kit/core`, live sync via `socket.io-client`. UI texts are in Russian.

## Commands

Run from `frontend/`:

- `npm i` installs dependencies. `npm run dev` runs `vite --host` (exposed on the LAN).
- `npx tsc` typechecks (`noEmit`). `npm run build` runs `tsc && vite build`, so type errors fail the build.
- No test runner and no linter. Verify changes with `npx tsc` and by checking the running app.
- The backend must be up on port 3001 and the user must be signed in, otherwise the socket handshake is rejected.

## Structure (FSD-like, `src/`)

- `app/` root component and navigation. `main.tsx` is the entry.
- `entities/` models and types: `user/model.ts` (session slice, `loadSession`), `comment/model/types.ts`.
- `features/` complete scenarios: `auth` (login/register, email verification banner), `comment`, `report`, `moderation` (admin only), `profile`, `help`. Each keeps its own `model/` (slice) and `ui/`.
- `shared/` has no business logic: `api/http.ts` (`request`, `ApiError`, token storage), `config/messages.ts` (all Russian UI strings), `ui/` (shadcn components), `lib/` (`cn`, `format`).
- `components/` board, columns, cards, card modal, comment form and list.
- `store/` store setup (`index.ts`) and `cardsSlice.ts`. `actions.ts`, `slices.ts`, `socket.ts`, `types.ts` live in `src/` root.

When adding UI, reuse `shared/ui` components and put new strings in `shared/config/messages.ts` instead of inline literals.

## State and data flow

Store reducers: `session`, `cards`, `columns`, `comments`, `reports`. Typed hooks are `useAppDispatch` and `useAppSelector` from `store/`.

- `actions.ts` defines shared actions (one per server event, plus the `fetchBoard` thunk) and re-exports `API`. `slices.ts` has the columns and comments slices (the cards slice is in `store/cardsSlice.ts`), which react to these shared actions through `extraReducers`. For example, `cardMoved` updates both `cards[].columnId` and `columns[].cardIds`.
- `socket.ts` (`bindSocket`) turns every incoming socket event into one of those actions. `socket` is created with `autoConnect: false`; the app connects it after sign-in and the JWT goes in the handshake `auth.token`. It refetches the board on reconnect, because events missed while offline are not replayed.
- `reportCreated`/`reportResolved` arrive only for admins (server room `admins`) and go to `features/report/model/reportsSlice.ts`.
- A socket `connect_error: unauthorized` or a server-side disconnect (ban, revoked token) dispatches `loadSession()` to re-check the session. Server `error` events are shown with `alert`.
- Reducers must stay idempotent. The sender applies `cardMoved` optimistically and then receives the server's broadcast of the same event. Adding a reducer that appends or toggles without checking will double-apply. Comment add and delete are also applied optimistically and rolled back on error.
- Column order is `columns[].cardIds`; `cards[].columnId` must stay consistent with it. Drops only target a column (cards are not droppable), so cards always append to the end and there is no reordering within a column.
- The `typing` indicator lives in the comments slice and expires after 2 seconds on a client-side timer.

## HTTP and auth

- `API` is `http://${location.hostname}:3001` (`shared/api/http.ts`), so a phone on the LAN can use the dev server.
- Use `request<T>(path, { method, body })` for REST. It adds `Authorization: Bearer <token>` from `localStorage` (`kanban.token`) and throws `ApiError(status, message, reason?)`. Show errors with `errorMessage(e)`.
- Roles are `UNVERIFIED`, `VERIFIED`, `ADMIN`. `UNVERIFIED` users can only view, edit their profile and report; writes are rejected by the server with 403. The client may hide controls, but the server is the authority. A banned user gets 403 with `reason`.
- A temporary comment ban (`bannedUntil`) blocks comment writes only; the server returns a Russian message to show as is.
