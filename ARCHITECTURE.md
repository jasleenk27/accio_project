# Twiggy Genie architecture

## Hosted request flow

The website serves the browser experience. The API origin exposes the bearer route that external evaluators use. Both reach the same hosted commerce service. Node is an alternative local runtime with its own database.

```mermaid
flowchart LR
    Browser["React browser"] -->|Session cookie| Site["Sites Worker"]
    Vite["Optional Vercel frontend"] -->|Same-origin API| Bridge["Vercel Node function"]
    Bridge -->|REST and bearer MCP| Site
    Judge["Evaluator"] -->|POST /api/eval/token| Proxy["Railway API"]
    Judge -->|Bearer POST /mcp| Proxy
    Proxy -->|REST and /api/mcp| Site
    Assistant["Managed assistant"] -->|Platform OAuth| Gateway["Managed /mcp"]
    Gateway --> Site
    Site -->|Chat| Agent["Genie and checked filters"]
    Agent -->|In-process JSON-RPC| Registry["Typed MCP tools"]
    Site -->|External MCP| Registry
    Site -->|REST| Core["Commerce operations"]
    Registry --> Core
    Core --> Menu["Read-only v1 catalogue"]
    Core --> Store["D1 workspace and revision"]
    Agent -->|Optional planning| Gemini["Gemini"]
    Agent -->|Constrained wording| Compact["Compact model"]
```

A typical request reads the profile, extracts restrictions, looks up eligible dishes and returns verified choices. A selection rechecks the current basket. Checkout takes a five-minute snapshot of the basket, profile, restrictions and version. A successful placement consumes the review and writes an order. If the total exceeds ₹2,000 or the saved budget, the first approval only opens a second review. A hard request limit blocks additions over that limit.

## Engineering trade-offs

| Decision | Benefit | Cost and mitigation |
| --- | --- | --- |
| Shared commerce functions and strict tool schemas | REST, chat and MCP agree about prices and allowable actions. | Two transport implementations can drift. The contract suite exercises each with an SDK client and checks the same names. |
| Versioned JSON workspace | A single conditional write can commit the hosted cart, review and conversation together. | Large histories increase the cost of each write. Keep 150 recent orders, expose 50 in a list, and split order storage before scaling. |
| Deterministic restrictions with optional model help | A provider outage leaves a usable ordering flow. | A parser can miss unfamiliar phrasing. Apply saved restrictions independently, block known unknowns, ask for one dish ID at a time and test paraphrases. |
| City-centre fallback with optional coordinates | Travel time works without an external geocoder or location permission. | A typed street address does not locate a point. Profile accepts a coordinate pair and labels the fallback. Changing city clears the pair. |
| Expiring review challenges | A changed cart requires a new review. One challenge cannot place two orders. | The API can check a challenge, not human intent. External clients must ask before each approval. |
| In-memory throttles | No separate service is needed to limit bursts on a single instance. | Counters reset on restart and are not shared between replicas. Use a coordinated gateway for deployment-wide quotas. |
| Accelerated simulated delivery | Reviewers can see a complete lifecycle in seconds. | Status advances every nine seconds, independently of the estimated travel time. No courier, payment or real restaurant is contacted. |

## Node request flow

```mermaid
flowchart TD
    Web["Web chat, cart and account"] --> API["Express routes"]
    API --> Identity["Google, Firebase or local scrypt"]
    API --> Genie["Genie request handler"]
    Genie --> AI["Compact, Gemini or Qwen"]
    AI -->|validated output| Genie
    Genie -->|Streamable HTTP| MCP["MCP server"]
    Client["External assistant"] -->|bearer token| MCP
    MCP --> Commerce["Commerce checks and order simulator"]
    API -->|REST| Commerce
    Commerce --> Catalog["Read-only v1 catalogue"]
    Commerce --> DB["SQLite workspaces and sessions"]
    Identity --> DB
```

The app and MCP endpoint run in one Node process. Each chat opens an SDK client connected to the actual HTTP listener. Its host comes from server configuration. The browser receives NDJSON events for completed tools, inference progress and the final result with fresh workspace state. A direct REST or MCP caller uses the same commerce logic.

## Data model

| Store | Identity and contents |
| --- | --- |
| Catalogue | Restaurant ID, dish ID and parent restaurant. In-memory maps index six cities and 120 menus. |
| sessions | A guest token digest or private account workspace UUID. JSON contains the delivery profile, temporary filters, quantity per dish, order snapshots, review and version. |
| guest_expiry | A guest workspace ID with an expiry 30 days after creation for browser sessions or one hour for isolated evaluation sessions. Older source versions receive an expiry at migration. |
| accounts | Workspace reference, unique identity realm and subject, normalized email and a verifier for local accounts only. Firebase subjects are UIDs scoped by project. |
| logins | Only the credential digest, account workspace reference, expiry and optional parent digest for an MCP grant. |
| Conversation | A session-bound workspace record remembers the last offered IDs, quantities, selection scope and pending challenge. Offers expire logically in ten minutes. Approval expires after five minutes. Raw chat history remains in the open page. |

The hosted SQL migrations live in [drizzle](drizzle/). These tables serve the Worker.

| Table | Identity, relationship and lifespan |
| --- | --- |
| `twiggy_workspaces` | One row per workspace. Includes JSON state, revision, optional expiry, one external grant digest and its expiry. Browser guests last 30 days and evaluation guests one hour. A Google subject owns a separate persistent row. |
| `twiggy_browser_sessions` | A digest links a browser login to its workspace. Email, authority marker and expiry support account and owner checks. A Google session lasts up to 12 hours. |
| `restaurant_access` | Owner, restaurant membership or a pending invite. A one-use invitation expires after 24 hours. A manager only receives tickets for their restaurant. Node also uses this table. |

SQLite writes use immediate transactions. A profile, filter or cart change increments the workspace version and invalidates any outstanding review. The chat handler checks for concurrent version changes while waiting for the model. Prices, ETA and blocks come from the catalogue. An order simulator computes current status from its creation time and cancellation flag. No payment processor or courier is contacted.

## Identity and session boundaries

- When Firebase is selected, the server uses Firebase's email/password REST endpoints, verifies the returned identity through account lookup, checks the configured project, and issues its own opaque session cookie. The emulator can run only on loopback in development with a demo project. Production uses HTTPS.
- Local accounts use a random salt and scrypt with N = 131072, r = 8 and p = 1. Passwords are compared using a fixed-length timing-safe check. Concurrent hashing and request rates are bounded. Local accounts and Firebase accounts have separate namespaces even if their email addresses match.
- Signup copies a guest workspace to a fresh account ID and invalidates the guest credential and any review. Login restores the account workspace. The site uses HttpOnly, SameSite Strict cookies with Secure enabled for HTTPS. A public session identifier prevents a stale browser tab from acting on the next user's workspace. Account changes refresh other tabs.
- Local logins expire after 12 hours. Firebase logins last at most one hour and require a fresh sign-in after expiry. Sign-out revokes the current session and its MCP credential. Other devices remain signed in. Provider-side changes such as a password reset can take until the service session expires to affect existing devices. Email ownership verification is not enforced.
- The account panel issues one replaceable MCP grant per login. Treat it as a password. Anyone with that token can inspect profile details, change the cart and submit simulated orders through the tools. A bearer token is scoped to the account workspace. This interface does not implement OAuth discovery.

## Shared REST and MCP contract

Both HTTP implementations dispatch commerce paths through `server/contract.mjs`. Their MCP registries and validation use `server/core.mjs`. Read-only requests skip database writes. Cart mutations validate a candidate copy before replacing lines, including atomic swaps. Reviews bind the account, version, canonical basket, saved profile and temporary filters. The preview protocol consumes each successful approval once. High totals bind a second, fresh ID to the first ID. Both channels require the original preview ID. A saved-budget overrun also requires a second approval. The first deadline remains fixed. Concurrent submissions cannot consume the same ID twice. Zod validates results against the shared schemas in `server/outputs.mjs` before commit.

## Model boundaries

1. Genie reads the profile and parses explicit restrictions. It stops on unsupported known exclusions, unresolved references and delivery-city conflicts. Saved diet and allergy rules also run inside commerce.
2. Gemini can propose a read-only request for dishes, cart, order history or clarification. A strict schema rejects extra keys. Extracted dietary requirements are combined with existing preferences, and a proposed amount or time cap can only tighten the parsed limit. The provider receives the request, delivery city and recent dish names. A ranking call includes eligible dish facts. The app omits stored email, address, coordinates, credentials and merchant descriptions. Basic redaction of numbers and email-like strings in chat is incomplete, so use fictional inputs.
3. Local Qwen runs on the CPU using a separate model context per inference. The parser handles intent and filters. A constrained grammar lets Qwen select a candidate from a short eligible menu. With either provider, the server checks the selected restaurant menu through MCP and constructs the recommendation from catalogue facts. Exact price, time and rating sorts take priority. When there is no choice to rank, the local path can skip inference.
4. The model cannot supply a write tool. Explicit user actions can change cart quantities. An ordinal follow-up such as “add the first one” references the same session and version, and checks the offered dish again. Chat checkout opens a review. Placement requires an explicit confirmation referencing an unexpired review. Totals above ₹2,000 need a second approval. External clients are responsible for obtaining human consent before sending confirmation.
5. Provider timeouts, unavailable models and invalid responses are marked in the UI. The fallback uses only supported rule-based language and catalogue checks. This synthetic dataset cannot establish real-world allergy safety.

## Node operational limits and tests

A single process keeps setup simple and lets the local model share weights. Model requests queue with bounded capacity. SQLite, process-local rate limits and short-lived conversation memory suit a single hosted instance with a persistent volume. Multiple replicas would need shared session storage, coordinated limits and shared conversational state. No production load or uptime claim is made.

The Node evaluation uses independent customers and the real HTTP MCP transport. The Worker evaluation uses a temporary SQL fixture and internal tool dispatch. See `results/intents.json`, `results/local-ai.json` and `results/browser.json`. The isolated account tests use temporary databases. The Firebase integration uses the official Auth emulator. The Gemini contract test supplies controlled HTTP responses. A separate live smoke test uses a configured key. See the [run instructions](README.md) for exact commands.


## Hosted Worker

The Worker bundles the same original catalogue, request parser, Zod tool schemas and commerce operations as Node. The hosted chat uses an in-process MCP JSON-RPC transport. Requests from an assistant use stateless Streamable HTTP. Both routes call the same dispatcher. It supports initialization, version discovery, notifications, ping, tool listing, structured tool calls and JSON or one-event SSE responses. A POST-only server returns 405 for a persistent GET stream.

Browser sign-in uses Google Identity Services. The Worker verifies the signature against the Google JWKS, the configured audience, issuer, expiration, verified email and the current guest session nonce. A D1 batch creates a workspace for a new Google subject, rotates the HttpOnly cookie and consumes the old guest session. Existing Google workspaces keep their previous contents. Login digests expire in 12 hours. Guest workspaces expire after 30 days. Signing out deletes the login and revokes the workspace's external grant. Customer data stays separate across login providers, even when the emails match.

Only the managed `/mcp` route may consume gateway identity headers when both `TRUST_PLATFORM_IDENTITY=1` and `MANAGED_MCP=1` are enabled. It retains the platform-scoped workspace and does not sign in a browser. The web client ignores those headers. External clients can use a short-lived Twiggy bearer grant at `/api/mcp` to work with a web account. Never enable the managed route behind a proxy that allows callers to supply identity headers.

D1 holds one versioned JSON workspace per owner, including the latest menu selection context and up to 150 recent orders. Tool mutations are committed by conditional update on the database revision. External grant validity is checked again on write. A conflicting write is rejected so the user can refresh. The hosted chat stages its operations together before committing. Chat clients should only use the final packet to update saved cart state. The web UI polls for edits from other clients. During an active delivery, an authenticated SSE stream pushes status changes to chat and tracking. The simulator rereads the user’s order every two seconds and stops after delivery, cancellation or a bounded timeout.

## Streaming and model limits

The server streams a sequence of newline-delimited JSON records. Qwen uses the native text callback and a constrained grammar. Gemini reads incremental UTF-8 server-sent events from streamGenerateContent. The app ignores non-answer parts and validates each partial response against phrasing built only from eligible commerce results. It replaces an interrupted or invalid answer with the verified commerce summary. A disconnected reader cancels pending generation. A tool that committed before cancellation is still effective.

The compact runtime predicts one word at a time with a 28-unit tanh network conditioned on the previous two tokens and a preference such as heat or budget. A grammar masks illegal continuations. Price, quantity, dish, restaurant and time slots come from the selected record. Training examples are synthetic and included in `scripts/train-speaker.py`. The shipped weights in `server/speaker.json` need no Python runtime. To retrain, install NumPy and scikit-learn and run the training script from the project root. This model handles a limited set of recommendation sentences. It cannot interpret arbitrary conversation or change a cart. Set a Gemini key for broader language planning.

The MCP client tests check discovery, malformed inputs, isolated users, credential replacement, expiry, revocation, concurrent writes and cross-client state. The streaming tests exercise split UTF-8 characters, incomplete SSE, content outside the allowed response, Qwen callbacks and the compact model. Gemini is simulated in default tests. The opt-in live Gemini test requires a configured key.


## Group permissions and preferences

An invitation is a short-lived random capability separate from account and MCP credentials. The host stores a digest and remaining allowance. Contributions check the guest's current city, dietary limits and dish eligibility, then validate the resulting host cart. SQLite uses an immediate transaction. D1 requires a matching host revision. The invited user receives the added quantity and dish ID only. A successful preview closes invitations before checkout.

Recent preferences come from the owner's non-cancelled order history. The agent searches each remembered dish again under the current restrictions before presenting it. A recommendation never carries authority to place an order. Time suggestions use IST. Weather suggestions use explicit customer input. Browser voice dictation only fills the composer.


## Public endpoints and dish pictures

The Railway Function exposes the Twiggy bearer contract at `/mcp` and forwards it to the deployed Worker's `/api/mcp`. Requests to `/api/eval/token` and the other commerce endpoints use the same origin and D1 database. The function fixes the upstream hostname and forwards only selected HTTP headers. It sends no cookies or browser identity headers. Browser visits to the root redirect to the canonical website, where sign-in and guest sessions stay on one origin.

The client resolves each menu name to a local WebP asset via `src/dishPhoto.ts`. The card reserves a square for the image, lazy loads it, and keeps price, dietary details and actions accessible independently. Photos have no role in eligibility or order validation.
