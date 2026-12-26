# Evaluation and operating limits

**26 December 2026 UTC** · Node 24.22.3 · npm 11.19.1 · Chromium 156 · Linux

The local release suite passed. It used a clean dependency install, temporary databases and local browser contexts. The source and the public deployment were tested separately. The public checks did not place any order.

## Results for the supplied requests

| Run | Passed | Constraint violations | Orders | Calls/task | Mean ms | P50 ms | P95 ms | Provider inference fee |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| [Node rules](results/intents.json) | 40/40 | 0 | 32 | 12.925 | 65.157 | 66.95 | 108.88 | $0 |
| [Worker compact](results/worker.json) | 40/40 | 0 | 32 | 13.600 | 12.407 | 9.53 | 24.35 | $0 |
| [Chromium replay](results/browser.json) | 40/40 | See browser assertions | 32 | Unmetered | Unmetered | Unmetered | Unmetered | $0 |

The [v1 dataset](data/twiggy_genie_v1/README.md) requires at least 25 end-to-end samples. Its 40 profiles and requests contain 13 distinct request texts. All ran without changing the supplied expectations. The Worker returned 17 recommendations, 15 alternatives, seven clarification questions and one refusal. The harness selects the first eligible offer, asks for checkout, approves, handles any second approval and checks the result. An appropriate refusal or clarification is a successful outcome. These numbers do not predict performance on unseen requests.

A task starts before token creation and ends after the last assertion. The times include follow-ups, model work where applicable and tracking checks. Tool counts include verification calls. Percentiles use nearest rank. Node uses HTTP MCP over loopback. The Worker uses internal dispatch with an in-memory SQL fixture. The two environments have different transport overhead. Streaming text fragments are not provider token counts.

### Microbenchmarks

After 20 warm-up calls, each row covers 100 requests to the compiled Worker with a local SQL fixture. No hosting or network delay is included.

| Operation | Median ms | P95 ms |
| --- | ---: | ---: |
| REST menu R001 | 0.723 | 2.003 |
| MCP get_menu | 0.753 | 1.958 |
| MCP search_dishes | 1.065 | 2.251 |

### Cost accounting

The local runs used no billable inference service. The $0 figures exclude compute, storage, network and hosting. The [previous Qwen run](results/local-ai.json) and [previous hosted run](results/remote.json) are historical artifacts from the original archive. The hosted measurement has a null cost. Its provider bill cannot be inferred from latency.

Gemini was simulated in the release suite. No live Gemini billing result is claimed. For a paid evaluation, configure the key and actual USD input and output prices per million tokens in a private environment. Run `npm run test:gemini` and `npm run eval:gemini` only when use of provider quota is intended. The evaluation computes (input tokens × input rate + output tokens × output rate) / 1,000,000 and includes reported thinking tokens in output. Unknown rates or incomplete usage leave cost null. Check the provider invoice for other charges.

## Additional checks

- [Regression results](results/regressions.json) record 30/30 on Node compact and 30/30 on the compiled Worker. These are targeted development cases. They cover peanut intolerance, meat avoidance, linked exclusions, written price and time limits, quantities, changed carts, declined checkout and profile conflicts. A command with two dish IDs asks which to handle first. It does not insert a partial basket.
- The shared cart operation produced zero mismatches across 96,000 comparisons. Each of 3,000 dishes was tried in its own city under four diets and eight allergen settings (none or one of seven). This matrix checks one dish in an empty cart. Mixed dishes, multiple allergies and natural language require separate tests.
- A clean private browser entered a delivery point, edited the street without losing coordinates, reviewed a ₹2,058 cart and required two approvals. The test checked the resulting order, cancelled it before preparation, reloaded and verified isolation in a second browser context. Two street labels alone gave D0001 the same 30-minute estimate. With R001 coordinates the estimate was 10 minutes.
- The local contract tests exercised Node and the built Worker with the MCP SDK. The separate Inspector CLI listed tools and retrieved R001. The route and schema source files were compared with the original ZIP. An organizer-side grading harness was unavailable.
- Signed test Google credentials exercised the browser and server paths. Real provider login, physical speech capture and a live Gemini call were outside this run.

## Public checks

A Chromium context with empty cookies opened the [website](https://twiggy-genie.prabhjot-sin-5817.chatgpt.site/), entered Genie, searched D0001, added the dish and displayed a ₹343 preview. It dismissed the preview, cleared the cart and reloaded. The session persisted with no orders. Google sign-in was not configured in the guest response.

The [competition API](https://twiggy-genie-production-ed653f82.up.railway.app/health) issued two isolated evaluation tokens. The SDK negotiated Streamable HTTP at `/mcp`, matched all 18 tool names, retrieved 25 dishes for R001, verified the empty cart against REST, and received 27 text deltas for a filtered request. GET on that POST-only MCP route returned 405 as expected. The public run used Twiggy compact. The latest source changes still require deployment and a fresh public check.

## Defensive checks and limitations

The release suite checks session isolation, checkout expiry, duplicate submission, revocation, changed browser identity, origin checks, production cookie flags, malformed inputs and eight untrusted merchant descriptions. The local limiter test accepts 30 compact chat messages in one session, checks HTTP 429 on the next request and confirms an independent session remains usable. A deterministic clock test checks expiry. Limits are local to a process or Worker instance. These tests do not establish a global quota, production load capacity or a comprehensive security audit.

## Reproduction

From the package root, run `npm ci --ignore-scripts`, then `npm run test:release`. Set `CHROMIUM_PATH` if Chrome is unavailable. Run `npm run benchmark` after the build. The [README](README.md#verification) lists opt-in public checks. The full remote evaluation creates simulated orders, so reserve it for an authorized test deployment.
