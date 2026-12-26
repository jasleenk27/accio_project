# Twiggy Genie

Twiggy Genie helps diners search 3,000 dishes from 120 restaurants in six Indian cities.  
Ask for a meal in everyday language, save dietary restrictions and review a simulated order before confirming.  
The web app and Model Context Protocol (MCP) clients share the same catalogue, cart rules and order tracking.

**India AI Open · Round 2 · AI Engineer (Build)**

[Live demo](https://twiggy-genie.prabhjot-sin-5817.chatgpt.site/) · [Ask Genie](https://twiggy-genie.prabhjot-sin-5817.chatgpt.site/#order) · [Menu](https://twiggy-genie.prabhjot-sin-5817.chatgpt.site/#dishes) · [Architecture](ARCHITECTURE.md) · [Evaluation](EVALUATION.md) · [Operator guide](OPERATIONS.md)

The catalogue is synthetic. Use fictional addresses. No payment, kitchen dispatch or delivery takes place. Ingredient tags cannot establish real allergy safety. The public deployment and this source package can be different versions.

## Setup

For Vercel, follow the [deployment steps](VERCEL.md). The frontend and API function use the existing hosted Worker. Backend code changes require a separate Worker update.

Use Node.js 24 and npm in the directory containing this file. The default Node app serves React, Express, SQLite, the bundled compact model and MCP in one process. It needs no API key, external database or model download.

```sh
npm ci --ignore-scripts
npm run build
npm start
```

Open [localhost:3000](http://127.0.0.1:3000/) or [the chat](http://127.0.0.1:3000/#order). For development use `npm run dev`. Stop the server with Ctrl+C. The first launch creates a local SQLite file. To persist it across restarts, keep the same writable database path.

### Environment

[.env.example](.env.example) lists the settings. You may copy it to `.env` beside package.json and restart after editing. Shell variables take precedence. Keep credentials in local or hosted secrets. Never publish a populated environment file, token, user database or private key.

| Setting | Purpose |
| --- | --- |
| `HOST`, `PORT`, `TWIGGY_DB` | Defaults are 127.0.0.1, 3000 and twiggy.sqlite. |
| `PUBLIC_ORIGIN` | Exact HTTPS origin without a trailing slash for production Node. |
| `AUTH_PROVIDER` | Local password accounts by default. Firebase requires its project ID and web API key. |
| `GOOGLE_CLIENT_ID` | Optional OAuth web client ID. Register the actual browser origin. No client secret goes into the client. |
| `AI_PROVIDER` | Node supports rules, compact, local Qwen and Gemini. The hosted Worker uses compact unless a Gemini key is configured. |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Optional server-side planning and ranking. Live requests can incur charges. |
| `INPUT_USD_PER_MILLION`, `OUTPUT_USD_PER_MILLION` | Actual provider prices for the optional Gemini evaluation. Unknown cost remains unreported. |

For hosted SQL migrations, owner access, optional models, Docker and provider setup see [OPERATIONS.md](OPERATIONS.md).

## Judge access and test logins

| Path | How to test |
| --- | --- |
| Public website | Open the live demo in a private window. Use **Ask Genie** or the menu as a guest. No account or shared password is required. The checked deployment offered guest access without Google sign-in. |
| Local customer | Open [Account](http://127.0.0.1:3000/#account), select **Sign up**, enter an unused address such as `judge-01@example.test` and choose a new passphrase of at least 12 characters. Sign out and sign in again with those details to check persistence. Use a different address for a second customer. |
| API or MCP evaluator | Request a fresh one-hour bearer token as described below. This workspace is independent of any browser cookie. |
| Restaurant manager | A signed-in owner generates a one-use invite. Use two different local accounts for an owner and manager. Follow [owner setup](OPERATIONS.md#ordering-and-restaurant-accounts). No privileged credentials are distributed. |

### Three-minute demo

1. Start in Bengaluru. Ask “Spicy vegetarian under ₹300 within 30 minutes, no peanuts.” Inspect the dish, price, ETA and tool activity. Say “add the first one”, then “checkout”. Reply “no” and confirm the cart remains.
2. Clear the cart and type “reset” to clear temporary restrictions. Use a fresh unrestricted guest for the next example. Enter “add 6 D0001”, then “checkout”. Six dosas cost ₹2,058. The first “yes” opens a second review. The second “yes” places the simulation. Open **My orders** and cancel before preparation.
3. In Profile, save a peanut exclusion. Search for D0010 or request lemon rice. The peanut-tagged item is blocked. The profile remains authoritative even when a message omits the restriction.

## API and MCP contract

Use the **API base** `https://twiggy-genie-production-ed653f82.up.railway.app` for the public evaluation flow. It redirects browser visits to the demo. Use `http://127.0.0.1:3000` to evaluate this source locally.

| Request | Purpose |
| --- | --- |
| `GET /health`, `GET /api/health` | Service and catalogue counts |
| `POST /api/eval/token` | Create an isolated evaluation profile |
| `POST /mcp` | Streamable HTTP with the evaluation bearer on the API base or Node |
| `GET /api/me`, `PUT /api/me` | Read or update a profile |
| `GET /api/restaurants`, `GET /api/restaurants/R001/menu`, `GET /api/dishes` | Search and inspect catalogue records |
| `GET /api/cart`, `POST /api/cart/items`, `PATCH /api/cart/items/D0001`, `DELETE /api/cart/items/D0001` | Read and change the basket |
| `POST /api/orders/preview`, `POST /api/orders/place` | Issue and consume a checkout challenge |
| `GET /api/orders`, `GET /api/orders/:id`, `POST /api/orders/:id/cancel` | Order history, tracking and cancellation |
| `POST /api/chat`, `POST /api/action` | Conversational requests and tool calls |

Send JSON to `POST /api/eval/token` with a profile such as the following.

```json
{"city":"Bengaluru","diet":"veg","allergens":["peanut"],"budget":500}
```

Use the returned `token` in the `Authorization: Bearer <token>` header on the same origin. Do not expose it in a URL or screenshot. The Vercel function accepts bearer requests at `/mcp`. The original Sites website reserves `/mcp` for the managed integration. External bearer clients on that website use `/api/mcp`. [All routes and examples](OPERATIONS.md#api-and-mcp).

### Exact tool names

| Task | Names |
| --- | --- |
| Profile and catalogue | `get_profile`, `search_restaurants`, `get_menu`, `browse_dishes`, `search_dishes` |
| Cart | `view_cart`, `get_cart`, `add_to_cart`, `update_cart`, `remove_from_cart`, `clear_cart` |
| Review | `preview_order`, `dismiss_preview`, `place_order` |
| Orders | `track_order`, `get_order_status`, `list_orders`, `cancel_order` |

Discover schemas with `tools/list`. Start with `get_menu` for `{"restaurant_id":"R001"}`. Pass `{"dish_id":"D0001","quantity":1}` to `add_to_cart` and compare `view_cart` with REST. Always present the preview and ask for approval before sending its `confirmation_id`. On `SECOND_CONFIRMATION_REQUIRED`, ask again and send both original and second IDs. Changed carts, profiles and filters invalidate the review. The original deadline is five minutes.

## Feature status

| Area | Status in this source |
| --- | --- |
| M1 and M2 | Interactive tour, six-city catalogue, saved profiles, cart, delivery point, checkout, tracking and cancellation implemented. Street text alone does not geocode an address. |
| M3 | All 18 tools retain their original names and typed schemas. Local Node and Worker tests exercise REST/MCP interoperability. The public API was checked separately. |
| M4 and M5 | The parser extracts supported constraints. Commerce enforces saved exclusions, availability, quantities, hard request caps and confirmations. Multiple dish IDs prompt clarification. Unsupported phrasing can still be missed. |
| M6 | 40 supplied cases, 30 extra conversation checks per runtime and a 96,000-case single-item eligibility matrix. See [results and limitations](EVALUATION.md). |
| Streaming and personalisation | NDJSON chat, tool durations, recent-order suggestions, SSE tracking, group links, limited Hinglish and browser-dependent dictation. |
| Optional providers | Local signed Google fixtures and simulated Gemini responses are tested. Real Google sign-in, live Gemini pricing and external provider availability depend on configuration. |

## Verification

```sh
npm run test:release
npm run test:inspector
npm run benchmark
```

The release suite builds the site, tests the API, runs the supplied cases and uses isolated Chromium contexts. Install Chrome or set `CHROMIUM_PATH` to a Chromium executable. Inspector uses npx. The benchmark uses the built Worker and an in-memory SQL fixture. To test a running deployment in a fresh browser and check the public bearer interface separately, run the following commands on a deployment you control.

```sh
npm run test:public:guest -- https://twiggy-genie.prabhjot-sin-5817.chatgpt.site
npm run test:competition -- https://twiggy-genie-production-ed653f82.up.railway.app
```

The browser check dismisses its preview and clears the temporary cart. The API check creates disposable evaluation workspaces and tests discovery, menu, cart parity, streaming and isolation. Neither public check places an order.

## AI usage log

The initial archive disclosed Codex assistance. This log records contributions by component. The archive did not contain a chronological transcript of earlier prompts.

| Stage | Assistance and scope | Evidence or limitation |
| --- | --- | --- |
| Original build | Codex assisted with catalogue loading, API and MCP, authentication, checkout, the React interface, tests, streaming, model training and deployment configuration. | The original v1 data and expected outcomes are preserved. The application does not load the evaluation prompts to answer requests. |
| Runtime | Compact model phrases checked recommendations. Optional Qwen ranks candidates. Optional Gemini proposes structured read operations and rankings. | The server computes prices and eligibility. Model text cannot authorize an order. |
| Review and fixes | Codex reproduced missed exclusions, price and time limits, quantity suffixes and partial additions. It updated parsing, added delivery point controls and wrote regression cases. | See [regression tests](tests/live/regressions.mjs) and [private checkout](tests/live/private-checkout.mjs). |
| Vercel integration | Codex added routing, a server-side bridge to the hosted Worker, browser and API tests, and deployment instructions. | The local bridge passed checkout with an in-memory database. Live checks covered guest preview, streaming chat and discovery of all 18 tools. Vercel deployment remains a separate step. |
| Validation and writing | Codex ran automated checks, compared public and local behaviour, and prepared setup, evaluation and architecture notes. | Results distinguish local fixtures, live guest access and earlier archived measurements. No official grading claim is made. |
