# LendLoop

Borrow what you need. Lend what you don't.

## English

Neighborhood tool lending board using Next.js App Router, TypeScript, Clerk, Convex and n8n. This is a development preview, not a production deployment or a verified take-home submission.

### Setup

1. Install Node.js 22+ and Docker. Run `npm install`.
2. Create a Clerk application and a Convex development deployment. Configure Clerk's Convex integration using https://docs.convex.dev/auth/clerk. Copy `.env.example` to `.env.local` and fill the public URL and Clerk keys. Run `npx convex dev` to deploy functions. Set `CLERK_JWT_ISSUER_DOMAIN` in the Convex environment.
3. In Convex environment variables set `ADMIN_SUBJECTS` to comma-separated Clerk user IDs for administrators. Never allow users to assign their own role. Use a single Clerk issuer for this deployment.
4. Run `npm run dev` and open http://localhost:3000.
5. Copy `.env.example` to `.env` for Docker Compose. Generate separate random 32-byte secrets for `OUTBOUND_HMAC_SECRET`, `INBOUND_HMAC_SECRET`, and `N8N_ENCRYPTION_KEY`. Set the first two in Convex as well. Set `CONVEX_SITE_URL` to the deployment's HTTPS .convex.site address; set `N8N_WEBHOOK_URL` in Convex to the HTTPS production webhook URL of your n8n instance. Convex cloud cannot reach localhost: expose only the webhook path via an authenticated/appropriately restricted HTTPS reverse proxy or use a private reachable development environment. Never expose the n8n editor publicly without protection.
6. Run `docker compose up -d`; create the n8n owner account locally. Import both workflow JSON files from n8n/ and activate them. The workflow examples use Code nodes with crypto and environment access enabled for this single-owner development instance; do not allow untrusted workflow editors.
7. Run `npm test` and `npm run typecheck`. Test with two distinct Clerk users and an admin: create a listing, submit overlapping requests, approve one, reject another, return a loan, observe the automation activity and test a duplicate signed writeback.

### Design

Public query returns only name and category for unreserved tools. Authenticated queries provide sanitized listing details and only loans involving the caller (admins can see all). Ownership and roles are enforced in Convex mutations; approvals check overlapping approved date ranges transactionally. Dates are UTC calendar days, inclusive. Listings are soft-deleted, and cannot be removed while an approved loan exists. A borrower may withdraw a pending request.

Request mutations atomically enqueue a minimal event and schedule an internal action. Events have stable IDs, bounded retry attempts and a visible failed state. n8n verifies the signed envelope, then sends a signed acknowledgment to Convex. A daily scheduled workflow retrieves overdue loans and writes mock reminders. Mock notifications are the idempotent activity records in Convex, not real emails. The integration does not disclose names, emails, addresses, or tool descriptions. Signatures cover purpose, timestamp and exact serialized payload; time window is five minutes. Separate secrets protect each direction; retries reuse event IDs, not signatures. Reminder keys are loan ID + UTC day. An n8n HTTP node retries transient failures and failed executions remain visible.

### Production changes

Use managed secrets, immutable audit logs, rate limits, pagination, durable queue monitoring, stable dependencies/lockfile, authenticated webhook ingress, hardened n8n runners, encryption and backup policy, separate service roles, key rotation, proper notification consent and provider idempotency, security review, accessibility and end-to-end testing. No claims of healthcare compliance. Code is AI-assisted; never submit or represent unverified experience. See the original job's mandatory LLM disclosure requirement.

## Русский

LendLoop — доска обмена инструментами между соседями: публикация объявлений, заявки на даты, одобрение и возврат, роли пользователя и администратора. Стек: Next.js, TypeScript, Clerk, Convex, n8n.

Для запуска нужны Node.js 22+, аккаунты Clerk и Convex, Docker. Подробные шаги выше: заполнить .env.local, запустить npm install, npx convex dev, npm run dev; для n8n заполнить .env, выполнить docker compose up -d, импортировать два workflow. Секреты не коммитить. Администраторы назначаются только серверной переменной ADMIN_SUBJECTS.

Права проверяются на сервере, даты бронирования не должны пересекаться. Публичный список раскрывает только название и категорию; автоматизации используют минимум полей. HMAC с отдельными секретами для двух направлений, ограничение времени подписи и идемпотентные записи. Уведомления пока только имитируются журналом, настоящие письма не отправляются. Для продакшена необходимы полноценные интеграционные тесты, аудит безопасности, защищённый прокси, резервное копирование, мониторинг и ограничение запросов. Это предварительная версия, не готовая к отправке работодателю без настройки и проверки.
