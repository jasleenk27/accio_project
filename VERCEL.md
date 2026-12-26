# Deploy Twiggy Genie on Vercel

## Publish the frontend

1. Extract the ZIP. Use the **contents** of `twiggy-night` as the root of your public GitHub repository. Keep the hidden files, including `.gitignore`, `.env.example` and `.github`. Use a normal Git push to include all files. Keep private keys and populated environment files out of Git.
2. In Vercel, choose **Add New → Project**, import that repository and choose the directory containing `package.json`, `vercel.json` and `api/bridge.js`. If you pushed the whole folder, set **Root Directory** to `twiggy-night`.
3. Use **Vite** and **Node.js 24.x**. Keep the checked-in build settings. No environment variables are required for the guest demo. Click **Deploy**.
4. Open the production URL in a private window. Confirm that no Vercel login is requested. Open `/health` and check for `"ok":true` and 3,000 dishes. In the menu, search `D0001`, add one, review the ₹343 order, return to the cart, refresh and clear it. Ask Genie for a vegetarian meal under ₹300. If any step fails, check the function logs before submitting.
5. Use the verified production URL for the website field. The public evaluator URL and three-line project description are in [README.md](README.md). Confirm the repository is public, check its history for secrets and verify the creation date against your brief before submitting.

## Where the data lives

Vercel builds the Vite frontend with `npm run build` and serves `dist`. The Node function in `api/bridge.js` forwards browser API requests to the existing [Twiggy Worker](https://twiggy-genie.prabhjot-sin-5817.chatgpt.site). The Worker owns sessions, orders, the database and AI. Each website origin has separate guest cookies. A new Vercel domain starts a new guest session.

The function forwards `/api/*`, maps `/health` to `/api/health` and maps bearer `/mcp` to `/api/mcp`. It validates browser origins, forwards only application cookies and selected headers, disables caching and streams responses. The Worker can rate-limit requests from the same proxy IP together. If the hosted Worker becomes unavailable the website cannot process orders.

This deployment does not update the Worker. Publish the updated Worker separately to make changes to its parser and other backend logic available online. Keep the existing database binding. See [operator notes](OPERATIONS.md). To use a different compatible Worker, set `TWIGGY_BACKEND_ORIGIN` to its trusted HTTPS origin on Vercel and redeploy. That server receives session credentials. Avoid the Vercel URL itself and the Railway evaluator gateway, which strips browser cookies.

Google login and Gemini are optional. Configure `GOOGLE_CLIENT_ID` and `GEMINI_API_KEY` on the Worker to enable them. Register the production website origin with Google as an authorized JavaScript origin. Keep the Gemini key out of the frontend and Git.

## Repeat the checks

Use Node 24 and Chrome, or point `CHROMIUM_PATH` to Chromium. The first test uses an in-memory database and a local simulation of the Vercel routes.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run build
npm run test:vercel
```

Use `npm run test:vercel:live` to test the local frontend and function against the configured hosted Worker. It creates disposable sessions, reads the menu, tries chat and clears a test cart without placing an order. To test the actual production deployment, replace the example origin in these commands.

```sh
npm run test:remote -- https://your-project.vercel.app
npm run test:public:guest -- https://your-project.vercel.app
```
