# Twiggy Genie demo and interview notes

## Three-line description

Twiggy Genie helps diners explore 3,000 dishes from 120 restaurants across six Indian cities.  
It checks saved diets, allergens, budgets and delivery estimates before offering a simulated checkout.  
The web interface and 18 MCP tools share the same cart, approval and order-tracking logic.

## Five-minute walkthrough

| Time | Demonstration | Key point |
| --- | --- | --- |
| 0:00–0:40 | Open the tour, select Bengaluru and enter Genie. | The catalogue keeps all original restaurant and dish IDs. |
| 0:40–1:30 | Ask for “spicy vegetarian under ₹300 in 30 minutes, no peanuts.” Expand tool activity. | The server checks the menu and calculates price and ETA. The compact network phrases the recommendation. |
| 1:30–2:10 | Save peanut as an allergen in Profile. Search for D0010. | The saved restriction is checked independently of the wording. On the updated local build, also try “Lemon rice please, I cannot tolerate peanuts” in a clean guest session. |
| 2:10–3:10 | In a fresh Bengaluru guest session, enter “add 6 D0001”, “checkout”, then “yes”. Show the second review. | ₹2,058 exceeds ₹2,000. An updated cart invalidates the preview. Use the local demo to confirm again, track and cancel before preparation. |
| 3:10–4:00 | Show the API check output, tool discovery and R001 menu. | External tools and REST share commerce validation. Each evaluation token selects its own workspace. Never show a token on screen. |
| 4:00–5:00 | Show the evaluation table, one additional regression case and the architecture diagram. | Explain how a correctly handled alternative can pass and why repeated wording limits conclusions. |

## Questions worth preparing for

**Why keep order placement outside model control?** Prices, availability and restrictions are deterministic. A checked snapshot expires after five minutes. External clients must present it and obtain consent before submitting the corresponding ID.

**Where has language understanding failed?** Earlier versions missed phrases such as “cannot tolerate peanuts.” The new parser records that exclusion and regression checks inspect the suggestions and basket. Unfamiliar expressions remain a limitation.

**How is the travel estimate calculated?** The application adds preparation time to great-circle travel at an assumed 25 km/h, rounded up to whole minutes. A mixed cart uses the largest individual ETA. The city centre is the default when no coordinates are provided.

**What would change at production scale?** Move session-level throttling to a shared service, separate order histories from the workspace document and measure real network and provider costs under realistic traffic.

**How was AI used?** Separate coding assistance from inference. Discuss the Codex-assisted components recorded in the README, the active compact model and the optional Gemini and Qwen paths. Only claim work and provider runs that can be demonstrated.
