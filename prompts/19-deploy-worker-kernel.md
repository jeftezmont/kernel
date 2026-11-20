# Prompt 19 · Deploy: everything goes to the `kernel` worker (kernel.jeftezmont.me)

> For Codex. Applies to the work from prompts 17 and 18 and to every deploy after them.

## Rule

- The only deploy target is the Cloudflare Worker **`kernel`**, served at **https://kernel.jeftezmont.me** (game at `/`, wiki at `/wiki/`). Config: `wrangler.jsonc` in the repo root (static assets from `./dist`, SPA fallback, custom domain `kernel.jeftezmont.me`).
- Deploy with `npm run build` and then `npx wrangler deploy` from the repo root.
- Do not create a new Worker, Pages project, subdomain or preview URL as the final target, and do not change the route or the custom domain.
- `public/wiki/` (`index.html`, `wiki.md`) is copied into `dist/wiki/` by the build. Do not delete or overwrite it.

## Task

- Once prompts 17 and 18 are done and `npm run build` passes, deploy them to the `kernel` worker with the command above.
- If anything from 17 or 18 was deployed somewhere else (another Worker, Pages, a preview URL), deploy it to `kernel` instead and say where the other copy is so Jefté can remove it.

## Acceptance checklist

- [ ] `npx wrangler deploy` output lists `kernel.jeftezmont.me (custom domain)`.
- [ ] https://kernel.jeftezmont.me/ loads the new build (new asset hashes) on desktop and phone.
- [ ] https://kernel.jeftezmont.me/wiki/ still loads.

## Deliverable

The Worker version ID from the deploy, the asset hashes now live, and one line for the wiki under **Estado de implementación** (prompt 19).
