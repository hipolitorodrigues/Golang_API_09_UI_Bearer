# Local Static UI — Cars API (`API_09`)

Static **HTML + Tailwind CSS (CDN) + HTMX (CDN) + Mustache + minimal vanilla JS** front end configured to consume the API (`API_09`) with **First-Party Login + JWT (`Authorization: Bearer`) + RBAC**.

- **Open in your browser:** [https://hipolitorodrigues.github.io/Golang_API_09_UI_Bearer/](https://hipolitorodrigues.github.io/Golang_API_09_UI_Bearer/)
- **Target API (`js/config.js`):** [https://golang-api-09-bearer.onrender.com](https://golang-api-09-bearer.onrender.com)
- **API Docs (Swagger UI):** [https://golang-api-09-bearer.onrender.com/docs](https://golang-api-09-bearer.onrender.com/docs)

This UI is a local convenience front end and may **not** expose every method available in the API (e.g., `PATCH /carros/{id}` and `GET /auth/me` can be tested via Swagger UI or Postman).

## What the UI provides

- **Public read:** list cars (`GET /carros`) and filter by brand (`?marca=`).
- **JWT Login (`POST /auth/login`):** access token is kept **only in memory** (never in `localStorage`). If the token expires or the user is deactivated, protected requests return `401` and the UI clears the session cleanly.
- **Role-based actions (RBAC):**
  - `viewer`: read-only cars + **My Account — Change password** (`POST /auth/change-password`).
  - `editor`: create (`POST /carros`), update (`PUT /carros/{id}`), delete (`DELETE /carros/{id}`) + **My Account — Change password** (`POST /auth/change-password`).
  - `admin`: car CRUD, restore `lista_carros` (`POST /reset`, preserving `users`), and manage users (`GET/POST /admin/users`, `PATCH /role`, `PATCH /status`).

## CORS

By default, the API allows `https://golang-api-09-bearer.onrender.com` and `https://hipolitorodrigues.github.io/Golang_API_09_UI_Bearer/` via `ALLOWED_ORIGINS`. If you serve this UI on another port, include that origin in `ALLOWED_ORIGINS` when starting the Go API.
