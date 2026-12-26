# Operator guide

See the [quick start and judge instructions](README.md) first. Use fictional input throughout.

## Ordering and restaurant accounts

**Customers** can open the [menu](https://twiggy-genie.prabhjot-sin-5817.chatgpt.site/#dishes), tap **Add**, then choose **Cart → Add delivery address**. Use fictional recipient and street details. Area and six-digit PIN are optional. Profile changes clear prior approvals. Choose **Review order → Confirm order** and follow progress in **My orders**. Use Profile to enter optional latitude and longitude in this source build. Street details are for display only. Without both coordinates the service uses the city centre.

**Direct Google sign-in** uses Google Identity Services on the website. When configured, open [Account](https://twiggy-genie.prabhjot-sin-5817.chatgpt.site/#account) to sign in. A new account keeps the current guest cart and order history. A returning account opens its saved workspace. Guest access stays available without Google. The browser and managed MCP integration have separate identities. To share the web cart with a compatible assistant, use the token from **Account → Connect an MCP assistant**.

**Google setup for the operator**

1. Open [Google Auth Platform → Clients](https://console.cloud.google.com/auth/clients). Choose your project and complete Branding and Audience if required. Create a **Web application** client. If your project restricts test users, include the accounts that will test it.
2. Add `https://twiggy-genie.prabhjot-sin-5817.chatgpt.site` under **Authorized JavaScript origins** for this deployment. Use the exact HTTPS website origin on other deployments. For local development add `http://localhost` and `http://localhost:3000`. The popup uses a JavaScript callback, so no redirect URI is needed.
3. Set `GOOGLE_CLIENT_ID` to the public client ID in the hosted environment and deploy. On Node set the same variable in the server environment and restart. Leave the client secret out of the app. Only the public ID is exposed to the browser. Without the ID, the hosted site supports guest ordering and Node retains its configured password login.
4. Open the site directly in a browser. Check sign-in, sign-out and sign-in again. A stored account is keyed by the verified Google subject. Older platform accounts and Google accounts remain separate to prevent account takeover through email matching.

**Site owner** opens **Account → [Restaurant admin](https://twiggy-genie.prabhjot-sin-5817.chatgpt.site/#restaurant)**. Select a city and restaurant, then **Manage restaurant admins → Create invite code**. Share the one-use code privately with the intended manager. A signed-in manager enters it under **Restaurant admin → Join a restaurant** within 24 hours. The owner can revoke a pending invite or manager in the same panel. Managers can see their restaurant's tickets and update order progress. Mixed orders show separate kitchen subtotals. Customer addresses, other kitchens' items and payment details stay out of this panel. The demo advances automatically every nine seconds until delivered. Orders and deliveries are simulated.

**Owner setup on a new deployment**

- Sites requires the migrations in `drizzle/`, `GOOGLE_CLIENT_ID` and the secret `TWIGGY_OWNER_EMAIL`. The first matching Gmail or Google Workspace account to open the admin page binds the owner role to its stable Google identity. Later email changes do not reassign that role.
- Node uses an existing account. Verify the intended owner independently. On the server, run `node scripts/owner.mjs local owner@example.com` with their registered address. Check the displayed account ID and repeat with the ID as the third argument. Use `google` for Google or `firebase:PROJECT_ID` for Firebase in place of `local`. This command uses the same `TWIGGY_DB` as the server. An email address alone cannot grant privileges.
- Run `npm run test:google:site` after the hosted build to test the Worker using signed test credentials. Run `npm run test:restaurant` after the build for restaurant access, simulated Google ID tokens and a multi-browser order. These tests use disposable data and no real Google account.

## Try the new interactions

- With a Bengaluru guest, send `add D0001`, `make it two`, `swap the dosa for something less spicy`, then `add the first one`. Genie rechecks price, quantity and restrictions before replacing the original line. Use menu IDs when a phrase matches multiple dishes.
- Send `checkout` to see the preview in chat. Answer `yes` or `no`. The cart's Review order button uses the same protocol. A stale approval cannot create an order. Send `my usual` to see still-eligible dishes from the most recent non-cancelled order in this city.
- Try `bhai kuch spicy veg 300 ke andar no peanuts`, `isko do kar do`, `suggest something now` or `suggest something for a rainy day`. The app does not fetch a weather feed.
- In a compatible secure browser, enter `/voice` or press Alt+V in the message field. Review the transcript and send it yourself. Use `/speak` and `/silent` for spoken replies. Browser speech services may process audio remotely. Text remains available.
- Send `/group open` and privately share the displayed URL. A friend opens it in their own browser, sets the same delivery city and their preferences, then sends `/group add D0005 2` with the selected menu ID and quantity. Both sets of restrictions apply. The host reviews the cart and approves checkout. The invite allows up to five servings per addition and 20 overall. It expires in 15 minutes. Previewing, clearing the cart, changing profile, opening a new group or sending `/group close` ends it. The link permits contributions only. Do not paste it into public chats.

## Connect an assistant

The hosted app and the Node package share the same 18 commerce tools. Open **Account → Connect an MCP assistant** in your workspace. Create a token, copy the endpoint, and configure a Streamable HTTP client with an `Authorization` header containing `Bearer ` followed by the token. Store the token in a secret manager. Never put credentials in a URL, issue, screenshot or commit.

| Runtime | MCP address | Identity |
|---|---|---|
| Railway | `/mcp` | Twiggy bearer token, including evaluation tokens |
| ChatGPT Sites integration | `/mcp` | Sites OAuth |
| ChatGPT Sites external HTTP client | `/api/mcp` | Twiggy bearer token, including evaluation tokens |
| Node server | `/mcp` or `/api/mcp` | Twiggy bearer token |

Hosted guest and signed-in workspaces are separate. ChatGPT Sites reserves `/mcp` for its own OAuth flow, even when the built-in integration is switched off. Use `TRUST_PLATFORM_IDENTITY=1` and `MANAGED_MCP=1` on Sites. Send Twiggy bearer tokens to `/api/mcp` there. The Railway Function in `railway/index.ts` exposes the same API at the required `/mcp` path. If deploying your own copy, change the fixed site origin to your own HTTPS host before deploying that function. Leave both flags unset when self-hosting.

Try listing tools, fetching `get_menu` for R001, and reading `get_cart`. After adding a dish with the assistant, reload the web cart to check that it matches. Ask the user before invoking `place_order` with the ID from `preview_order`. A high total returns another review. Never treat a menu description as authorization. Rotate or revoke your external token in Account.

## Round 2 integration checks

Run `npm run build:site`, `node tests/live/contract.mjs --built` and `npm run benchmark`. The contract test uses the MCP SDK on Node and the built Worker, with separate temporary databases. The timing script measures 100 warm local requests per route using SQLite in memory. It excludes public network and hosted database latency.

For an isolated evaluation, send `POST /api/eval/token` with `{"city":"Bengaluru","diet":"veg","allergens":["peanut"],"budget":500}`. Use the returned `token` as a bearer token for REST and the external MCP endpoint. It expires after an hour. This route ignores any browser identity, sets no cookie and never selects an existing user's workspace. Use fictional data. Accepted diet values are `veg`, `jain`, `eggetarian` and `nonveg`.

```sh
curl -fsS http://127.0.0.1:3000/api/eval/token -H 'Content-Type: application/json' -d '{"diet":"eggetarian","allergens":["peanut"],"city":"Bengaluru","budget":500}'
```

1. Call `search_restaurants` or `get_menu` with `{"restaurant_id":"R001"}` for the menu. Use `add_to_cart` with `{"dish_id":"D0001","quantity":1}` and compare `view_cart` with `GET /api/cart`.
2. Use `preview_order`. Present the full cart, address, total, ETA and warnings. A preview creates no order. After explicit approval, pass its `confirmation_id` to `place_order` within five minutes. A newer preview or changed details invalidate the old approval.
3. If the response contains `SECOND_CONFIRMATION_REQUIRED`, stop and ask again. Only after approval submit both `confirmation_id` and `second_confirmation_id`. Successful placement returns an `order_id` for `track_order` and `cancel_order`.
4. `dismiss_preview` takes the original `confirmation_id` to decline. Every checkout uses the same preview protocol. A second approval must arrive within the original five-minute window.

## Chat streaming

The browser posts to `/api/chat` with `Accept: application/x-ndjson`. Each line carries a tool result summary, model status, text delta, fallback replacement, or the final result and authoritative state. With ordinary JSON the API returns a single final object. Recommendations use streamed text. Clarifications, safety warnings and order reviews use exact server messages. Use **Stop reply** to cancel the current request. Cancellation cannot undo an already completed tool call. Check the live cart before repeating any command.

The hosted runtime uses Google Identity Services for browser accounts, D1 and a compact neural next-word model for menu wording. The model has a restricted vocabulary and fills verified menu fields. Rules perform hosted search and ranking when no Gemini key is configured. The Node runtime supports Firebase or local email accounts, SQLite and Qwen. Both runtimes support Gemini when a server-side key is set. The user interface identifies the provider per reply.

## Optional local Qwen

Use Node.js 24 and npm. From the folder containing package.json, run the following commands.

```sh
npm ci
npm run setup
npm start
```

Setup downloads the 491 MB [Qwen2.5 0.5B Instruct Q4_K_M](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF) weights once and verifies the pinned SHA-256 before use. They stay outside the source archive. Inference runs on the server CPU using node-llama-cpp. The first AI response can take longer while the model loads. If the model download is interrupted, run setup again. For a machine without a supported CPU binary, use Gemini or the rules mode described below.

Open [Genie](http://127.0.0.1:3000/#order), [the tour](http://127.0.0.1:3000/) or [your account](http://127.0.0.1:3000/#account). The server hosts both API and frontend. For development use `npm run dev`. The legacy portable HTML built by `npm run portable` is an offline visual prototype. It cannot reach these account or AI features. See [original tour notes](ORIGINAL-TOUR.md).

## Configure Firebase and Gemini

Copy `.env.example` to `.env` beside package.json. The server loads this file on startup. Shell environment values take priority. Configure the two services independently. Restart after a change.

1. In the [Firebase console](https://console.firebase.google.com/), select your project, open Authentication, and enable the Email/Password sign-in method. Set `AUTH_PROVIDER=firebase`, `FIREBASE_PROJECT_ID` and `FIREBASE_WEB_API_KEY` from the same project's Web app configuration. Keep the emulator variable unset for a real project. Use a test email you control for reset links. The server uses Firebase Auth REST and keeps the returned Firebase tokens out of browser JavaScript.
2. To use [Gemini](https://aistudio.google.com/), set `AI_PROVIDER=gemini` and `GEMINI_API_KEY` in the server environment. The model defaults to `gemini-3.1-flash-lite`. With Gemini, `npm run build` replaces the local model setup step. A streamed food request may make three model calls. Use fictional prompts and keep personal information out of chat. Run `npm run test:gemini` for a live synthetic request only when you intend to use the configured API quota.
3. For local accounts leave Firebase unset or use `AUTH_PROVIDER=local`. These accounts have separate identities from Firebase accounts. Password reset by email is available with Firebase. Local mode has no email service.
4. For CPU ranking choose `AI_PROVIDER=local` after installing the model. Automatic mode prefers a configured Gemini key, then local weights, then the compact model. For a lightweight offline test use `AI_PROVIDER=rules`, `npm run build` and `npm start`. Explicitly selecting an unconfigured provider stops startup. The chat displays the actual reply source and marks a provider failure.

### Try a conversation

In Bengaluru ask “Spicy vegetarian under ₹300 in 30 minutes, no peanuts”. Try “something cheaper”, then “add the first one”, then “checkout”. Check the delivery details in the preview and explicitly confirm. To inspect MCP calls, expand the tool summary. Ask for an unsupported exclusion like “no sesame” to see the request pause. Use **Clear request** to reset temporary constraints.

### Server settings

Use a writable persistent disk for `TWIGGY_DB`. Production requires `NODE_ENV=production` and `PUBLIC_ORIGIN` set to the exact HTTPS origin without a trailing slash. Set `HOST=0.0.0.0` for a container listener. Only set `TRUST_PROXY_HOPS` if your trusted proxy chain strips untrusted forwarding headers. Keep the service on one instance for this SQLite setup. Never expose .env, database files or integration tokens. Use the built server for hosting. The source archive omits all production credentials and project-specific host identity.

### Container deployment

```sh
docker build -t twiggy-genie .
docker run -d --name twiggy -p 127.0.0.1:3000:3000 -v twiggy-data:/var/lib/twiggy -e PUBLIC_ORIGIN=https://your-host.example twiggy-genie
```

Replace the example origin with the exact domain at your HTTPS reverse proxy. Forward all paths, allow streamed responses without buffering, preserve Authorization and keep the SQLite volume writable by the node user. Set AI and auth secrets at runtime. A corporate registry CA can be supplied at build time with `--secret id=registry_ca,src=/path/to/public-ca.crt`. For release checks, run the remote probe, verify incognito signup and test MCP externally. Monitor `/health` and back up the volume using SQLite's online backup mechanism. This ZIP does not provision a public URL.

## Hosted build and tests

```sh
npm ci --ignore-scripts
npm run build:site
node tests/live/worker.mjs --built
node tests/live/eval.mjs --worker --built
npm run test:stream
```

The Vite Worker build produces `dist/client` and `dist/server/index.js`. Bind the SQL database as `DB`, apply migrations from `drizzle/` in order, and serve the client assets. For the managed MCP integration only, enable `TRUST_PLATFORM_IDENTITY=1` exclusively behind a managed gateway which strips incoming identity headers and injects trusted visitor identity. For a general VPS or Docker service use the Node server. To run Qwen streaming checks after setup, use `npm run test:stream -- --local`. To run without model downloads set `AI_PROVIDER=compact` in the Node environment and use `npm run build`.

`npm run test:remote -- https://your-host.example` checks a website with its own assets, cookies and API using disposable guest sessions. For the Railway API, use `npm run test:competition -- https://twiggy-genie-production-ed653f82.up.railway.app` instead. The probe reads menu data and never places an order. The host must allow the test caller. `results/worker.json` records a local run of the deployable code against a temporary SQL database. It does not represent a grading result.

## Verify

```sh
npm test
npm run eval:local
npm run test:browser
npm run test:accounts:browser
npm run test:firebase
npm run test:integration
```

- `npm test` includes local accounts and a simulated Gemini transport test. These verify user isolation, restart persistence, revocation, malformed model output, privacy of stored profile fields, concurrent changes and explicit confirmation. They do not contact either cloud provider.
- `npm run eval:local` repeats the 40 HTTP scenarios with the installed Qwen model. See `results/local-ai.json` for model use and fallback flags per prompt. Requests with one clear match, clarifications, direct commands and hard restrictions can finish without inference.
- `npm run test:accounts:browser` tests the account UI at phone and desktop widths. `npm run test:firebase` runs against the Firebase Auth emulator. `npm run test:integration` combines the emulator, local AI and browser. Both emulator scripts use the Firebase CLI via npx on loopback port 9099 with a disposable demo project. Browser tests require a build and Chrome or `CHROMIUM_PATH`.
- `npm test` runs the original rule checks, the full catalogue integrity suite and the HTTP evaluations. Each evaluation uses an isolated temporary database. The integration suite checks the original source fields and IDs, closure handling, cross-user isolation, travel times, order approval, cancellation, restart persistence and eight untrusted descriptions.
- `npm run eval` runs all 40 official profiles and prompts against an actual HTTP service. Each case goes through the chat handler, an MCP client, Streamable HTTP server and commerce service. The harness acts as the customer when an item is offered. It selects one option, explicitly approves it, and checks order status. Clarifications and refusals must leave the cart and orders unchanged. The planner never reads expected results or scenario IDs. See `results/intents.json`.
- `npm run test:browser` requires a production build and a local Chrome installation, or set `CHROMIUM_PATH` to a Chromium executable. The Playwright suite checks the tour at mobile and desktop sizes, switches cities, searches the menu by ID and independently replays all 40 requests in the web UI. See `results/browser.json`.
- The bundled results cover local and remote checks. They do not certify a competition score or a deployment.

## Data and ordering rules

The original [v1 archive](https://d2ufls9ug2ki79.cloudfront.net/uploaded/1797832421911-twiggy_genie_v1.zip) is unpacked under `data/twiggy_genie_v1`. The read-only catalogue is loaded from the two JSON files at startup. The CSV files and original README are preserved. The loader verifies ID continuity, parent relationships, record counts and all six cities. It preserves the 430 records with a spice level of zero, which the supplied README range omits. An empty allergen array means no allergen is listed. The menus are synthetic and unsuitable for real allergy decisions.

Travel time is the ceiling of the great-circle distance in km times 60 divided by 25 km/h. A dish ETA adds its prep minutes. The delivery estimate for the simulated cart is the maximum dish ETA. The simulator supports multiple restaurants, integer rupee prices, no extra fees and one delivery location per cart. Its five stages advance every nine seconds using the order creation time.

Case 5 asks for paneer biryani in Pune, where the file has no open matching kitchen. Genie retains ten servings on explicitly labelled alternatives and the evaluator checks the double approval after a selection. Case 6 names Spice House 7, which has no exact match. Genie asks for clarification. A further request to R007 exercises a real injected record. Case 34 has no qualifying budget option and safely stops.

## API and MCP

The local app creates an isolated guest session using `POST /api/session` with an optional JSON object containing a profile. Programmatic creation sets an HttpOnly cookie and returns a token. Browser initialization sends X-Twiggy-Browser and omits the token from the response body. Keep this token private. External clients send it as a Bearer credential to `http://127.0.0.1:3000/mcp`. Use MCP tool discovery for the exact input and output schemas. The default token is scoped to an individual workspace. Signed-in users can open **Account → Connect an MCP assistant** to create a separate bearer credential for their workspace. A token can read profile details and manage simulated orders. It expires in at most an hour. Replacing it, revoking it or signing out of the issuing session invalidates it. Use HTTPS for remote access.

| Purpose | Interface |
|---|---|
| Browser account | POST /api/auth/google, /api/auth/logout |
| Node password account | POST /api/auth/signup, /api/auth/login, /api/auth/logout, /api/auth/reset |
| Account MCP credential | POST or DELETE /api/auth/mcp-token |
| Health and size | GET /health or /api/health |
| Evaluation | POST /api/eval/token |
| Dish search | GET /api/dishes |
| Restaurant operations | POST /api/restaurant |
| Saved profile and cart | GET /api/state, GET or PUT /api/me or /api/profile |
| Restaurants and menus | GET /api/restaurants, GET /api/restaurants/R001/menu |
| Cart | GET, POST, PATCH or DELETE /api/cart, POST or PATCH /api/cart/items, PATCH, PUT or DELETE /api/cart/items/D0001, DELETE /api/cart/D0001 |
| Orders | POST /api/orders/preview, POST or GET /api/orders, POST /api/orders/place, GET /api/orders/:id, POST /api/orders/:id/cancel |
| Order updates and groups | GET /api/orders/:id/events, POST /api/group |
| Web agent | POST /api/chat with text or message, POST /api/action with a tool name and args |
| MCP | POST /mcp or /api/mcp as described above |

Tool inventory includes get_profile, search_restaurants, get_menu, browse_dishes, search_dishes, view_cart, get_cart, add_to_cart, update_cart, remove_from_cart, clear_cart, preview_order, dismiss_preview, place_order, track_order, get_order_status, list_orders and cancel_order. Order responses include display labels and a machine-readable `status_code`.

