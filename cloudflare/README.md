# Cloudflare Worker Multiplayer Setup

This folder contains a lightweight **Cloudflare Worker + Durable Object** WebSocket server so you can drive together in the same world from any phone, tablet, or computer — no database required, and it runs on **Cloudflare's free tier** (using SQLite-backed Durable Objects).

## 1. Install & Log In

```bash
cd cloudflare
npm install
npx wrangler login
```

## 2. Deploy the Worker

```bash
npm run deploy
```

Wrangler will print a URL like:

```text
https://timberland-multiplayer.<your-subdomain>.workers.dev
```

Verify it's live by opening `https://timberland-multiplayer.<your-subdomain>.workers.dev/health` in a browser — you should see `{"ok":true,...}`.

## 3. Connect the Game

Your WebSocket URL is:

```text
wss://timberland-multiplayer.<your-subdomain>.workers.dev/ws
```

Either:
- **Quick way:** Open the game, click **Online**, paste that `wss://...` URL, pick a nickname (e.g., `Dad`), keep the room code (e.g., `family`), and click **Join World**. Then tap **Copy Invite Link** and text it to your son!
- **Permanent default:** Add this environment variable to your build/deployment settings for `timberlandexplorer.serverless.id` so it's prefilled on every visit:

  ```env
  VITE_MULTIPLAYER_URL=wss://timberland-multiplayer.<your-subdomain>.workers.dev/ws
  ```

  Then trigger a redeploy of the frontend.

## Allowed Origins (Pre-configured)

`wrangler.toml` is already configured to accept connections from your HTTPS site:

```toml
[vars]
ALLOWED_ORIGINS = "https://timberlandexplorer.serverless.id"
```

If you also want to test multiplayer from `localhost` or another preview URL, append that origin (comma-separated) and run `npm run deploy` again.

## Hosting the Frontend on Cloudflare Pages (Optional)

From the project root:

```bash
npm run build
npx wrangler pages deploy dist --project-name=timberland-explorer
```
