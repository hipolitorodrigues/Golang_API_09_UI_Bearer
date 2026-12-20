# UI Estática Local — API de Carros (`API_09`)

Interface estática em **HTML + Tailwind CSS (CDN) + HTMX (CDN) + Mustache + JS vanilla mínimo** configurada para consumir a API de Carros (`API_09`) com **Login próprio + JWT (`Authorization: Bearer`) + RBAC**.

- **Acesse no navegador:** [https://hipolitorodrigues.github.io/Golang_API_09_UI_Bearer/](https://hipolitorodrigues.github.io/Golang_API_09_UI_Bearer/)
- **API alvo (`js/config.js`):** [https://golang-api-09-bearer.onrender.com](https://golang-api-09-bearer.onrender.com)
- **Docs da API (Swagger UI):** [https://golang-api-09-bearer.onrender.com/docs](https://golang-api-09-bearer.onrender.com/docs)

Esta UI é um front-end local de conveniência e pode **não** expor todos os métodos da API (ex.: `PATCH /carros/{id}` e `GET /auth/me` podem ser testados em `/docs` ou no Postman).

## O que a UI oferece

- **Leitura pública:** listar carros (`GET /carros`) e filtrar por marca (`?marca=`).
- **Login JWT (`POST /auth/login`):** o `access_token` fica **apenas em memória** (nunca em `localStorage`). Se o token expirar ou o utilizador for desativado, a API retorna `401` e a UI encerra a sessão local automaticamente.
- **Permissões por perfil (RBAC):**
  - `viewer`: somente leitura de carros + seção **Minha conta — Alterar senha** (`POST /auth/change-password`).
  - `editor`: criar (`POST /carros`), editar (`PUT /carros/{id}`), excluir (`DELETE /carros/{id}`) + seção **Minha conta — Alterar senha** (`POST /auth/change-password`).
  - `admin`: CRUD de carros, restaurar apenas `lista_carros` (`POST /reset`, preservando `users`) e administrar utilizadores (`GET/POST /admin/users`, `PATCH /role`, `PATCH /status`).

## CORS

Por padrão, a API libera `https://golang-api-09-bearer.onrender.com` e `https://hipolitorodrigues.github.io/Golang_API_09_UI_Bearer/` em `ALLOWED_ORIGINS`. Se servir a UI em outra porta, informe a origem em `ALLOWED_ORIGINS` ao subir a API Go.
