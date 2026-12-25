# VlaDDoS Network

Independent international B2B partner sourcing and deal origination across Asia, Latin America and Africa. One private message starts the conversation. The home page, contact page, Mozambique comparison and existing partner links share one composer. Countries describe sourcing destinations, not verified network coverage.

The Counterpart is the public editorial system: a single invitation to write. It reframes the original character artwork, signature, paper, engraved gold and fuchsia cord in new compositions. See [The Counterpart](research/COUNTERPART.md) for the design system and review notes.

## Interactive walkthrough

The cover offers editable examples for merchants, providers and affiliates. The [deal simulator](https://www.vladdos.com/#deal) models one unpaid fee statement using the same share rounding and release conditions as the private desk. All four conditions apply to both partners in the example. Values stay in memory until explicitly printed, downloaded or added to a draft. Currency selection changes the unit without converting the amount. The [provider comparison](https://www.vladdos.com/#checks) reuses the detailed reviews and carries the company setup into the selected market.

See the [90-second demo and product research in Russian](research/PARTNER_DEMO_RU.md).

## Run and verify

The public message uses **automatic delivery selection**. A successful `/health` response declaring durable intake enables the existing persistent API. Without that verification, visitors review the full message and send it themselves in a private Telegram chat with `@V1aDDoS`. A manual handoff never creates a database receipt. Long drafts have a complete-text copy fallback.

`VITE_BRIEF_DELIVERY=auto` is the default. Explicit `telegram` and `desk` modes remain available. The Telegram route requires neither a bot token nor a backend; it does not enable the private Deal Desk, analytics or growth worker. The three reviewed initial field notes now also have bilingual static pages and a public catalogue fallback; new dynamic publications still require the persistent service.

To review the built site and both intake states without loading production credentials, start the disposable QA server:

```bash
npm run build
npm run qa:serve
# http://127.0.0.1:3100
```

The QA server uses a temporary SQLite database and a local notification receiver. Set `QA_INTAKE_DISABLED=1` before starting it to exercise the durable submission error. Stop it with Ctrl+C.

Node 24 is recommended. Local and Docker installations use Node's SQLite API. Vercel uses the SQLite-compatible `libsql` driver to connect directly to the approved Turso database; the schema and commercial engine are shared.

```bash
npm ci
cp .env.example .env
# Configure ADMIN_TOKEN with a strong random value (at least 32 characters).
npm run dev
```

The frontend at `http://127.0.0.1:5173` proxies the API at port 3000. For a production build served by the actual intake service:

```bash
npm run build
npm start
# http://127.0.0.1:3000
npm test
```

`npm test` builds first, then tests HTTP → SQLite → response, legacy migrations, privacy boundaries, retries, qualification, matching, bilateral permission, signed schedules, sourcing mandates, attribution conflicts, parent/sub-partner splits, exact commission arithmetic, collection/activation holds, payouts/recoveries, acquisition approval/suppression, research security, outbox recovery and editorial behavior. Tests and browser QA use disposable databases; fixture companies are never production seed data.

## Commercial operations

The private `/admin` desk has ten sections: Overview, Traffic, Requests, Introductions, Agreements, Payments, Affiliates, New companies, Companies and Alerts. It speaks English and Russian, names records by their companies and takes ordinary sums and percentages; the ledgers still keep whole minor units and basis points (`src/desk.ts` translates both ways, `shared/desk-errors-ru.json` holds the Russian text of every refusal). [Operating model](commercial/OPERATING_MODEL.md), [agreement preparation schedule](commercial/AGREEMENT_SCHEDULE.md) and [verification evidence](commercial/VERIFICATION.md) explain the implemented flow and launch boundaries.

Paid sourcing mandates can be signed against a verified client before an introduction. Other agreement models require an actual introduction. Record structured signed obligations and every beneficiary split before the first fee statement. Overview separates gross fees, collections, affiliate liabilities, payout reserves, paid costs, retained cash and collected net contribution. Payouts are evidence records for external payments, not transfers performed by this service.

Traffic shows the page views, where readers come from, their clicks to providers and partners, visits by a partner code, and what each prepared guide waits for, over 7, 30 or 90 days.

New companies stores source-backed company research, manual contact permission, draft approval, suppression and follow-up dates. Replied enquiries convert into the existing CRM without becoming verified automatically. LinkedIn positioning, editable post drafts, discovery questions and four clearly labelled prospect research starting points are included. Optional AI drafting reuses the existing AI Gateway variables and caps attempts at ten per UTC day; template drafts work without an AI key. No outreach is sent automatically.

## Partner offers

Eight places on the site can carry one offer of a partner programme beside a finished result, with a line about the reward under it. `shared/partner-programs.json` lists the programmes: who each suits, in which countries, for which industries, where its terms are and when they were read. To switch one on, paste the link the programme gives into its `link` and release the site. While `link` is empty, the build leaves the programme out of the pages and visitors see nothing about it. Where two programmes suit the same reader, the one that stands higher in the list is offered. The list never reaches a provider comparison, so it cannot change the order there.

## Product architecture

- `shared/taxonomy.json`: one active catalogue of regions, countries, industries, company types and capabilities. Methods and settlement currencies belong to their country context.
- `src/network.ts`: shared frontend labels and route metadata.
- `src/pages/Home.tsx`, `src/components/Editorial.tsx`, `src/components/Layout.tsx`: original artwork, compositions, signature, navigation and footer with the updated positioning.
- `src/pages/RetainedExplore.tsx`: original market cards, country compositions and About layout, populated from the shared catalogue and new business copy.
- `src/components/PaymentRoutePlanner.tsx`: a self-serve payment route plan backed by market research, with a prefilled RFP and an optional quote for paid sourcing.
- `src/pages/ProviderFit.tsx`: checks provider onboarding by market, method, entity and settlement. Published comparisons for UPI, Pix and M-Pesa use source-linked evidence. Review requests go to the sourcing queue for any catalogue market.
- `src/pages/CryptoFit.tsx`, `shared/crypto-fit.json`: the same check for accepting cryptocurrency, from the providers' own documents with the date each was read.
- `shared/partner-programs.json`, `src/partnerOffers.ts`, `src/edition/PartnerOffer.tsx`: the partner programmes, the choice of one for a reader, and the offer itself.
- `growth/outbound.mjs`, `src/components/TrafficDesk.tsx`: which outside links are counted and under what name, and the desk screen with the counters.
- `src/pages/NetworkPages.tsx`: network, industries, contact, legal and field-note content.
- `src/pages/ConnectionEngine.tsx`: both legacy URLs open the same message composer. See [message intake research and rollout](research/MESSAGE_INTAKE_RU.md).
- `operations/desk.mjs`: validation, additive migration, CRM, qualifications, matching candidates, introductions, agreements, revenue records and notification outbox.
- `operations/request-alert.mjs`, `operations/telegram-alerts.mjs`: a request as its owner reads it in Telegram, and the paired bot chat that carries it.
- `operations/desk-access.mjs`: the one-time code and the session that open the desk through that chat.
- `shared/request.mjs`: what a request says, in words the desk and the alert share.
- `operations/commercial.mjs`: signed schedules, sourcing deliveries, affiliates, claims, allocations, payout/recovery evidence, acquisition and founder reports referencing the existing desk records.
- `operations/research.mjs`: a bounded, requested official-source page reader with public-address validation, DNS pinning, redirect rejection and social-platform exclusions.
- `operations/managed.mjs`: Vercel entry to the same application using remote Turso, request-scoped notification delivery through `waitUntil`, and authenticated daily maintenance.
- `server.mjs`: persistent Node HTTP service, SQLite, authenticated operations endpoints and bilingual SSR.
- `api/service.mjs`: optional Vercel same-origin gateway to that persistent service.

Routes: `/`, `/network`, `/industries`, `/markets`, `/markets/:country`, `/find-a-partner`, `/join`, `/about`, `/contact`, `/knowledge`, `/knowledge/:slug`, `/privacy`, `/terms`, `/admin`. EN is default; `?lang=ru` is Russian. Internal links retain the selected language.

`/affiliates`, `/teams`, `/payment-partners`, `/merchants` and `/apply` permanently redirect to the appropriate new flow with query parameters preserved. `/api/apply` remains compatible with existing integrations and databases. Old application records and references are preserved. New submissions use VN references.

## Intake and privacy

`POST /api/opportunities` handles both structured tools and free text. With `format: "message"`, the server derives tentative tags from the text, disregards supplied tags and stores one unverified record. Every request produces a notification; one that says too little arrives without a sound. The opportunity and its notification commit together before the API issues a reference. A repeated request ID with the same normalized payload returns the same reference; changed details under that ID return 409. The composer reuses a request ID for the same payload during an in-page retry. A browser receipt contains only the reference and entry route; the contact-bearing draft is cleared after success. No available offer or matching result is fabricated.

The contact can be a business email or valid Telegram handle. Capabilities remain self-declared and unverified at receipt. A referral code records a claimed source; it does not establish entitlement to remuneration. No credentials, financial accounts or identity documents should be submitted through this form.

Database, WAL and shared-memory files are set to owner-only permissions. Admin API responses are no-store and require a Bearer credential: the operations key, which stays in browser memory, or a session opened with a one-time code from the paired Telegram chat. A session lasts up to 30 days; the browser keeps its token in local storage and the server keeps a digest. `/admin` is noindex. Public APIs and editorial bootstrap never expose applicant records. The Foundation access model is one authorised operator; individual identities and role permissions are required before expanding the operations team.

Page views, clicks on links to providers and partners, and visits by a partner code are counted without cookies or visitor identifiers and kept for 90 days. Only addresses the site itself publishes count. A reader who sends Do Not Track or Global Privacy Control, a robot and another site are left out, in the browser and again on the server. A click on a partner's link keeps its time, page and source, to check against the partner's own report; everything else is a daily sum.

The form reports success only after a valid durable API response. On an unavailable service it retains the text and offers a private Telegram handoff or copy action. The visitor sends that message manually.

## Deal Desk

Open `/admin` and choose **Sign in with Telegram**. The bot sends a one-time code to the paired chat: a button for the same device and digits for another one. So whoever reads that chat can open the desk; a new `ADMIN_TOKEN` ends every session. The `ADMIN_TOKEN` itself opens the desk as well, and is the only way in until a chat is paired.

1. Review real received opportunities and preserved legacy applications. Old briefs enter as `unclassified / unverified`; manually classify their scope before matching.
2. Record entity, operating-scope and source evidence, owner, next follow-up and expiry. Qualify after verification. Record evidence of permission to share separately from enquiry consent.
3. Review candidates derived only from eligible saved opposite-side records with overlapping industry, country and capability, requested company types and different company records. Closed, unsuitable, unverified and expired records are excluded.
4. Propose an introduction only when both sides have sharing permission. Mark an actual introduction with evidence; current scope, verification and bilateral permission are rechecked before proceeding. No message is sent automatically to either party.
5. Record the signed commercial model, payer/fee basis/exclusions in terms, attribution, currency, share if agreed, start/end dates and agreement reference.
6. Record statement-backed amounts in their agreement currency. Due, invoiced, received and void are separate states. Reporting does not convert currencies or invent revenue from transaction volumes. Immutable statement references prevent retries from creating a second amount after a status change.
7. Add interaction notes and review the event history. Exact contacts deduplicate automatically; merging company records requires identity evidence. A shared company name or email domain is not sufficient evidence.

Legacy status updates and Deal Desk updates remain synchronized with the original application and audit tables. Application records and references are preserved. Commercial tables are additive. Upgrading the original introduction-only agreement schema requires a checked transactional SQLite table reconstruction to support sourcing mandates; agreement IDs, fees, child references, custom indexes and triggers are preserved. Back up a live database before upgrading.

## Reliable notifications

For Telegram, set `TELEGRAM_BOT_TOKEN` as a server secret and optionally `TELEGRAM_BOT_USERNAME` to check the bot's identity. Use a dedicated bot. In **Deal Desk → Alerts**, create a connection link, open it in the intended private chat, press Start and confirm within ten minutes. Send a test from the same screen. A paired chat receives the whole request: the contact, the message and everything the desk knows about it, in as many messages as it takes. Its button (`/admin?lang=ru#REFERENCE`) opens the request in the desk. A test sends the latest request. [Telegram bot setup](https://core.telegram.org/bots).

For an HTTPS receiver, set `NOTIFICATION_WEBHOOK_URL` and `NOTIFICATION_WEBHOOK_SECRET`. When a Telegram chat is paired, it becomes the delivery destination. The same outbox tracks both transports. Deployment verification records are omitted from notification delivery.

The HTTPS receiver gets JSON `{ event, id, reference, deskPath }` and a stable `Idempotency-Key`. A 2xx response acknowledges the webhook. The Telegram Bot API acknowledges `sendMessage` with `ok: true`. Failed requests retry with exponential backoff up to a six-hour interval, and pending jobs survive restarts. Delivery is at least once. Deduplicate webhook events by their IDs. If Telegram's acknowledgement is lost, the alert goes out again under the heading “Повторно”. A lease coordinates concurrent delivery, and the desk shows the state and next retry for each reference.

## Production deployment and migration

**Vercel now has a managed persistence path.** On 10 November 2026 the original production `/health` returned HTTP 503 with no configured backend. With the owner's explicit approval, Turso Starter ($0/month at provisioning) was created as `vpan-commercial` in the existing Vercel team and connected to `vpan` production. Its Marketplace-managed `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` stay in the hosting environment. No production credentials are downloaded into local files.

When these two Turso variables are present, `api/service.mjs` routes the existing API to `operations/managed.mjs`. This runs the same CRM, migrations, attribution and fee logic against remote libSQL. It does not open a local database on Vercel. Configure `ADMIN_TOKEN`, `CRON_SECRET` and `PUBLIC_SITE_URL` as hosting variables. Intake rate limits persist in the database across function instances; private endpoints still require the operations key. The `ADMIN_TOKEN` and `CRON_SECRET` created during setup are Secret variables.

New-enquiry notifications are committed to the same outbox as the enquiry. `waitUntil` retains the first delivery attempt after the confirmed receipt; the authenticated Vercel daily cron at `07:00 UTC` retries pending delivery and runs editorial maintenance. The configured webhook receiver is still required for actual notification delivery. Vercel functions do not rely on background interval timers. AI publication is disabled by default in the example configuration.

The legacy persistent-service gateway remains available when Turso is not configured. This retains compatibility with an existing Node host and SQLite volume. A backup and deliberate migration are required before importing any existing operational database; the newly provisioned database does not imply that past Telegram conversations or an unidentified historical volume have been imported.

For Vercel application rollback, promote the last known good deployment that already uses Turso. For database recovery, confirm the Marketplace plan's recovery window, then restore to a separate private database and reconcile enquiries received after the restore point before updating the production binding. [Turso point-in-time recovery](https://docs.turso.tech/features/point-in-time-recovery).

The optional Node/Docker topology uses a mounted SQLite volume and HTTPS reverse proxy and can serve the complete website and API. The following volume procedure applies to that topology; it is not needed for the Vercel-managed Turso connection.

Before touching a live volume:

1. Identify the actual existing service and database. If there is an existing persistent volume, retain it. The Compose volume identity `pan-data` is deliberately preserved for data compatibility; the service name is `network`.
2. Make a consistent private backup and verify it can be opened:

```bash
DB_PATH=/path/to/current/partners.sqlite npm run backup -- /private/backup/before-network.sqlite
```

3. Run the candidate service against a copy, inspect preserved counts/references and run the tests. Never use a production copy as a public preview database.
4. Configure `PUBLIC_SITE_URL=https://www.vladdos.com`, `ALLOWED_ORIGIN=https://www.vladdos.com`, a strong `ADMIN_TOKEN`, persistent `DB_PATH`, and the notification receiver. Keep secrets outside Git and mount them read-only where possible.
5. `docker compose up --build -d` preserves the mounted database. Use one persistent service initially; do not spread SQLite writes over ephemeral serverless instances or independent hosts.
6. Verify a designated synthetic enquiry → reference → desk row → notification acknowledgement. Remove or clearly mark the synthetic record. Verify auth rejection, EN/RU source, canonical/hreflang, 404, redirect and a backup restore before routing public traffic.

For the split Vercel topology, set `INTAKE_SERVICE_ORIGIN` to the exact HTTPS origin of the persistent backend and the same strong `INTAKE_GATEWAY_TOKEN` on Vercel and the backend. The backend then requires that gateway key for API access and trusts forwarded client IPs only on authenticated gateway requests. `TRUST_PROXY=0` remains the default; enable it separately only behind a trusted reverse proxy. The gateway requires a token of at least 32 characters and carries no database or admin key into the public client. Production Node startup rejects placeholder admin credentials and mismatched public/allowed origins.

`vercel.json` preserves legacy redirects, serves prebuilt RU HTML for `?lang=ru`, and forwards `/api/*`, `/health`, RSS and dynamic guide pages to the persistent service. An unset/unreachable service returns 503 and cannot produce a false receipt. Preview API routing has been checked for an honest 503 when the persistent service is absent. End-to-end cloud intake still requires that service and its configuration.

Rollback: restore the previous application image first. The original application tables remain compatible. Restore a backup only with the service stopped and after reconciling enquiries received since it was taken; blindly replacing a live database would lose newer records. Retain the newer database as a private recovery artifact.

## SEO and editorial continuity

Node SSR returns the correct EN/RU HTML and reciprocal alternates using the explicitly configured public HTTPS origin. A build generates both languages for all public static routes, a sitemap and robots rules. Administrative and internal shell pages are not indexed. Dynamic knowledge content is available from the persistent service; existing drafts, publication state and histories are retained. The old brand is normalized when legacy editorial content is read, without changing applicant data.

The retained growth worker can be disabled with `GROWTH_ENABLED=0`. Its optional AI/Search Console integrations require separate credentials; they are not needed for partner intake. No live AI publication or Search Console access was tested by mocked connector tests.

Read [the strategy and market sources](research/NETWORK_STRATEGY_2026-10-27_RU.md), [release verification](research/NETWORK_VERIFICATION_2026-10-27.md) and [design decisions](research/NETWORK_DESIGN_SYSTEM.md). Commercial, operator and legal particulars must reflect the real operating entity before public launch. The repository supplies no fabricated clients, licences, metrics or partnerships.

## Refinement verification (28 October 2026)

See [the audit and release plan](research/NETWORK_REFINEMENT_2026-10-28_RU.md) and [evidence](research/verification-2026-10-28/).

```bash
npm test                 # production build, typecheck, tests with disposable databases
npm run format:check
npm run qa:serve         # loopback-only disposable SQLite + local notification receiver
npm run release:check -- https://candidate-host
```

The QA server prints the path of its private session file, containing a temporary Deal Desk key. It never opens the configured production database. `QA_PORT=3101 QA_INTAKE_DISABLED=1 npm run qa:serve` runs the unavailable-backend scenario. These test keys and databases stay outside the repository. The notification transport uses a real local HTTP sink, not Telegram or a production notification service. With `QA_TELEGRAM=1` a stand-in bot is paired instead, and its alerts and sign-in codes are written to `telegram.jsonl` beside the session file.

The read-only release check cannot establish production readiness on its own. A designated end-to-end request, authenticated desk inspection, real notification acknowledgement and a recoverable database backup remain release gates.

## UI/UX evolution (5 November 2026)

The November design introduced the floating header, keyboard-operated search, expanded footer and market filters. The December update replaced its intake controls with a private message.

`src/evolution.css` defines the current surface, border, control-radius and motion tokens and is imported after the retained styles. Extend the appropriate section there for new controls instead of introducing a page-specific visual system. Keep transactional behavior in the existing components and service.

See [the design and verification record](research/UI_UX_EVOLUTION_2026-11-05_RU.md) for scope, responsive checks and the disposable browser-to-database test. This UI candidate is prepared on `codex/ui-ux-evolution`.
