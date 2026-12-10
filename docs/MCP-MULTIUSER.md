# Multi-user MCP: the plan

Today the agent path is single-tenant by construction: one static token and one
`KANBAN_MCP_USER_ID` in the server's env. A new account cannot connect its own
OpenCode, because there is nothing to connect to and nothing that names it.

This document is the plan that fixes that, and the line around what it will not do.

## The boundary

**Ship**

1. A token per account, created and revoked in the web app.
2. A remote MCP endpoint on the API, so OpenCode connects with a URL and a
   header instead of running a file from a cloned repo.
3. One panel that shows the snippet and the last time each token was used.

**Do not ship**

- OAuth. Headers are enough for a board.
- Per-user project roots. Those are paths on the owner's disk; remote clients get
  `projectKey` as a label and nothing more.
- Any change to the eight tools or their rules. Agents still cannot move a card
  into a Done list.

## Where it stands

| Piece | File | Today |
| --- | --- | --- |
| Transport | `server/src/mcp.ts` | stdio only, spawned by OpenCode as `node server/dist/mcp.js` |
| Auth | `server/src/middleware.ts` | one bearer in `KANBAN_MCP_TOKEN`, scope fixed by `KANBAN_MCP_USER_ID` |
| Door | `server/src/index.ts` | `/api/mcp/*` REST routes, same board handlers as the web app |
| Prisma | `server/prisma/schema.prisma` | no token table |

The consequence, in one sentence: the only account that can use an agent is the
one whose id sits in the server's environment.

## Design

### 1. Data

```prisma
model McpToken {
  id         String    @id @default(cuid())
  userId     String
  user       User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  label      String    @default("agent")
  tokenHash  String    @unique
  createdAt  DateTime  @default(now())
  lastUsedAt DateTime?
  revokedAt  DateTime?

  @@index([userId])
}
```

Only the sha256 of the token is stored, the same rule as `Session.tokenHash`.
The plain value is shown once, at creation, and never again.

### 2. Endpoints

All behind the normal session cookie, so only the owner can mint a token for
their own board.

| Route | Does |
| --- | --- |
| `GET /api/mcp-tokens` | list `{ id, label, createdAt, lastUsedAt }` — never the secret |
| `POST /api/mcp-tokens` | create; responds once with `{ token, ...row }` |
| `DELETE /api/mcp-tokens/:id` | set `revokedAt`, not a hard delete, so the journal can name it |

Token shape: `cf_` + 32 random bytes as base64url. The prefix makes a leaked
token searchable in logs without revealing anything.

### 3. Resolving the caller

`requireMcpAuth` tries, in order:

1. The env token, if configured. Keeps the existing stdio setup working and is
   the owner's escape hatch.
2. sha256(bearer) → `McpToken` where `revokedAt is null`. Sets `userId` from the
   row and touches `lastUsedAt` at most once a minute.

Anything else is a 401. No user id ever comes from the request body.

### 4. Remote transport

The API mounts an MCP endpoint at `/mcp` using the SDK already in
`server/package.json`:

```ts
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
```

- `POST /mcp` handles JSON-RPC; `GET /mcp` opens the SSE stream.
- Stateless first: one `McpServer` per request, no session map. A session store
  buys nothing until a tool needs to outlive a request.
- Guard with the same bearer resolution as `/api/mcp`.

### 5. One tool layer, two transports

Extract from `mcp.ts` what actually implements the tools into
`server/src/mcp-tools.ts`: a factory that takes a board client and returns the
eight tool registrations. The stdio server keeps its HTTP client; the remote
server talks to the same handlers through a client bound to the resolved user.

The extraction is the risky part and the reason this is not a one-hour change:
it must not alter a single tool's behaviour, especially the Done guard.

### 6. The panel

In the web app, next to Projects: **Connect an agent**.

- "Create token" → label field, then the value once, with a copy button.
- Below it, the snippet, pre-filled with the host and the token:

```jsonc
"mcp": {
  "cardflow": {
    "type": "remote",
    "url": "https://cardflow-api-zn9m.onrender.com/mcp",
    "headers": { "Authorization": "Bearer cf_…" }
  }
}
```

- A list of tokens with created / last used, and Revoke.

## Migration and rollout

- The Prisma change is additive: a new table, no column moves. The deploy doc's
  warning about non-additive migrations does not apply, but run it before the API
  deploys the code that reads it.
- Order: migration → API (auth + `/mcp`) → web (panel) → docs.
- Existing stdio users are untouched: env path still resolves first.

## Testing

- Unit: hash lookup, revoked token rejected, unknown token rejected, env token
  still wins.
- Integration: create a token through the session API, then call `/mcp` with it
  and assert the board belongs to that account.
- E2E: two accounts; an agent on account B must never see account A's cards.
- Manual: OpenCode with the remote entry, `kanban_list_today` returns that user's
  cards.

## Risks

| Risk | Why it matters | Mitigation |
| --- | --- | --- |
| Render free tier sleeps | first tool call after idle blocks ~40s, and an MCP client may time out before the API wakes | keep-warm already pings every 10 min; document a longer client timeout |
| Long-lived SSE on a free instance | one open stream per agent session counts against a small box | stateless transport, no per-session state to leak |
| Token in `opencode.jsonc` | it sits in plaintext on the user's disk | show once, revocable, prefix to grep logs |
| Two transports drifting | the stdio and remote paths could answer differently | one tool module, one set of handlers; e2e covers both |
| Password change | sessions are revoked today; tokens must follow | revoke all `McpToken` rows in the same handler |

## Work breakdown

| Step | Est. |
| --- | --- |
| Schema, migration, token helpers | 1h |
| Token endpoints + unit tests | 1.5h |
| Auth resolution (env legacy + hash) | 0.5h |
| Extract `mcp-tools.ts` without behaviour change | 2h |
| `/mcp` Streamable HTTP endpoint | 2h |
| Connect-agent panel | 2h |
| Docs, e2e, manual pass | 1.5h |

Roughly 10–11 hours: one long day, or two half days with the token half shipped
first. The token half is independently useful — it is the only piece the web app
needs — so it can merge before `/mcp` exists.
