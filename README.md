# APKK Backend — Surveillance Data Ingestion API

Node.js + Express + MongoDB (Mongoose) + TypeScript REST API that receives and stores
call logs synced from Android devices. Lenient ingest — missing fields get defaults.

## Project structure

```
src/
  index.ts                  # entry point — connects Mongo, starts server
  app.ts                    # express app wiring (cors, json, rate limit, routes)
  config/                   # (env handled via dotenv)
  models/
    Device.ts               # deviceId (unique), apiKey hash, lastSeen, isActive
    CallLog.ts              # callerNumber, type, duration, timestamp, device_id
  controllers/
    authController.ts       # POST /api/auth/register
    syncController.ts       # POST /api/data/sync (call logs only, lenient)
    dashboardController.ts  # GET /api/dashboard/recent, /stats
  routes/
    auth.ts  data.ts  dashboard.ts
  middleware/
    auth.ts                 # JWT Bearer OR X-API-Key auth
    rateLimiter.ts          # global + stricter sync limiter
    asyncHandler.ts
    errorHandler.ts
  types/index.ts            # wire payload types
  utils/validators.ts       # runtime payload validation
tests/api.test.ts           # jest + supertest + mongodb-memory-server
```

## Setup

1. **Prerequisites:** Node.js 18+, MongoDB running locally (or a MongoDB Atlas URI).

2. **Install & configure:**

   ```bash
   npm install
   cp .env.example .env
   # edit .env — at minimum set JWT_SECRET
   ```

3. **Run:**

   ```bash
   npm run dev      # development (tsx watch)
   npm run build    # compile TypeScript to dist/
   npm start        # run compiled server
   npm test         # run jest tests (uses in-memory MongoDB)
   ```

   Server listens on `PORT` (default `5000`).

## API usage

### 1. Register a device

```bash
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name": "pixel-7"}'
```

Response:

```json
{
  "deviceId": "dev_ab12cd34ef56",
  "apiKey": "apk_<64-hex-chars>",
  "token": "<jwt>",
  "message": "Store the apiKey securely — it cannot be retrieved later."
}
```

> Save `apiKey` on the device — only its SHA-256 hash is stored server-side.

### 2. Sync data (bulk) — OPEN endpoint

`/api/data/sync` is a **public ingest endpoint** — no credentials required.
Anyone can POST data; unauthenticated records are attributed to the shared
`public-ingest` device. If you DO send valid credentials, records are
attributed to that device instead:

```bash
curl -X POST http://localhost:5000/api/data/sync \
  -H "Content-Type: application/json" \
  -d '{
    "calls": [
      {"callerNumber": "+911234567890", "type": "incoming", "duration": 42, "timestamp": "2026-12-22T10:00:00Z"}
    ]
  }'
```

Credentials are optional:

```bash
# No auth at all — goes to public-ingest device
curl -X POST http://localhost:5000/api/data/sync -d '{...}'

# Or attribute to a specific device
-H "Authorization: Bearer <jwt>"
# or
-H "X-API-Key: <deviceId>:<key>"
```

Call records are **leniently validated** — nothing is rejected. Missing or invalid
fields fall back to defaults:

| Field | Default when missing/invalid |
|---|---|
| `callerNumber` | `"unknown"` (a bare string/number is treated as the number) |
| `type` | `"incoming"` (must be `incoming`/`outgoing`/`missed` to be kept) |
| `duration` | `0` |
| `timestamp` | current time |

Each record is upserted on `(device_id, callerNumber, timestamp)` so re-sending
the same batch is idempotent. Response reports `inserted` / `updated` / `rejected`
counts (only over-1000-item overflow counts as rejected).

### 3. Dashboard endpoints

```bash
curl http://localhost:5000/api/dashboard/recent  -H "Authorization: Bearer <jwt>"
curl "http://localhost:5000/api/dashboard/recent?deviceId=dev_xxx" -H "Authorization: Bearer <jwt>"
curl http://localhost:5000/api/dashboard/stats   -H "Authorization: Bearer <jwt>"
```

## Design notes

- **Upsert strategy:** `bulkWrite` with `updateOne` + `upsert` —
  one DB round-trip per batch, unordered so one bad doc doesn't fail the batch.
- **Dedupe:** unique compound index on `(device_id, callerNumber, timestamp)`
  prevents duplicate call-log syncs.
- **Indexes:** `timestamp` and `device_id` indexed on every collection;
  `(device_id, timestamp)` compound for per-device timelines.
- **Rate limiting:** global per-IP limiter (default 120 req/min) plus a stricter
  30 req/min limiter on `/api/data/sync`.
- **Payload safety:** batches capped at 1000 items per collection; JSON body
  limit 5 MB; invalid records are counted as `rejected`, not fatal.
- **Auth:** JWT (`Authorization: Bearer`) or device API key (`X-API-Key:
  <deviceId>:<key>`). API keys are stored hashed (SHA-256).

## Environment variables

See `.env.example`:

| Var | Purpose |
|---|---|
| `PORT` | HTTP port (default 5000) |
| `MONGO_URI` | MongoDB connection string |
| `JWT_SECRET` | JWT signing secret |
| `JWT_EXPIRES_IN` | Token lifetime (default `7d`) |
| `API_KEY_PREFIX` | Prefix for generated device keys |
| `RATE_LIMIT_WINDOW_MS` / `RATE_LIMIT_MAX` | Global limiter config |
