# QuickOps · Ops Queue

A local request queue built with Next.js App Router, TypeScript and SQLite. A coordinator can add requests, filter the queue, and assign work according to priority, skills and available effort points.

![Queue after the first assignment](docs/queue.png)

[View the mobile layout](docs/mobile.png)

## Run locally

Use **Node.js 24** and npm. The server uses the built-in `node:sqlite` module. No database installation, credentials or environment file is needed.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). The first API operation creates `.local/queue.sqlite` and imports the three agents and nine pending requests in `data/seed.json`. Stop and restart the server to use the same file. To try a fresh queue without changing an existing one, start with an unused file path, e.g. `OPS_DB_PATH=.local/demo.sqlite npm run dev` on Linux or macOS.

### Quick check

1. Click **Run assignment**. Expect six new assignments, including R109 to Dev. R105 lacks a matching skill. R106 and R108 exceed the free capacity of every qualified agent.
2. Click **Run assignment** again. Expect zero new assignments with the same three outstanding IDs and exactly the same queue.
3. Select **Unassigned** and **P1** together. Only R105 remains visible. Clear both filters.
4. Create a one-point UI request. It starts pending. Run again to assign it to Mira, using the last point. Restart the server and refresh to confirm ten requests remain.

### Tests and production run

Stop the development server before switching modes. The tests create and remove their own temporary databases.

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm start
```

## HTTP API

| Method and URL | Success | Response |
| --- | --- | --- |
| GET /api/agents | 200 | `{"agents":[{"id":"A1","name":"Anika","capacity":4,"skills":["api","ui"]}, ...]}` |
| GET /api/requests | 200 | `{"requests":[...]}` in processing order, including assignment and reason fields |
| POST /api/requests | 201 | `{"request":{...}}` with generated ID, UTC timestamp and pending status |
| POST /api/assignments/run | 200 | `{"assignedCount":6,"unassignedIds":["R105","R106","R108"]}` for the original seed |

Create with JSON. Only the four fields below are accepted. Title length after trimming is 3–120 Unicode code points. Priorities are integers from 1 to 3, effort is an integer from 1 to 5, and skills are `api`, `ui`, `data` or `security`.

```sh
curl http://localhost:3000/api/requests \
  -H 'Content-Type: application/json' \
  -d '{"title":"Review menu controls","priority":1,"skill":"ui","effortPoints":1}'

curl -X POST http://localhost:3000/api/assignments/run
```

Example request object returned by the create and list endpoints (ID and time are illustrative).

```json
{
  "id": "R-BA28F3295E61",
  "title": "Review menu controls",
  "priority": 1,
  "skill": "ui",
  "effortPoints": 1,
  "createdAt": "2026-11-10T10:30:00.000Z",
  "assignedAgentId": null,
  "unassignedReason": null
}
```

Invalid creation returns 400 for malformed JSON, 415 for the wrong media type or 422 for invalid fields. A busy SQLite database can return a retryable 503. Unexpected storage failures return 500. Errors include a code, message and optional field map, e.g. `{"error":{"code":"validation","message":"Check the request fields.","fields":{"priority":"Select a priority from 1 to 3."}}}`.


