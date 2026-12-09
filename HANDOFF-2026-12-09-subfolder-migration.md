# HANDOFF — subfolder migration EXECUTED (2026-12-09 ~03:00 EST)

The fork now deploys at **spacecoastlabs.com/satellites/** (was satellites.spacecoastlabs.com,
which 301s here permanently). Executed by Claude from the SCL project per Mike's GO
(HANDOFF-2026-12-08-satellites-subfolder.md in the SCL repo). All checks green.

## What changed in this clone (commit on deploy/scl-static-hosting)

Build-time base: `VITE_SITE_BASE=/satellites/` → vite `base` (both app and admin configs),
inlined as `import.meta.env.BASE_URL` (guard `?? '/'` keeps Node/tests at the root).

- `src/lib/placePage.ts` — `siteBase/siteBaseDir/withBase/stripBase` helpers; `isPlacePath`,
  `bootPlace`, `homePath`, `addressOf` are base-aware.
- `src/app/head.ts` — canonical resolution goes through `withBase`.
- `src/globe/textures.ts`, `src/engine/catalog.ts`, `src/imagery/endpoints.ts`,
  `src/lib/telemetry.ts`, `src/ui/timelapse/Timelapse.tsx` — every runtime URL builder rides
  the base (catalog fetches, globe textures, geo/geo-frames API calls, events beacon, share link).
- `index.html` — `__SITE_BASE__` placeholder for the favicon/texture/catalog preload refs
  (replaced by the overflightHtml plugin next to `__SITE_ORIGIN__`).
- `vite.config.ts` — base config, `__SITE_BASE__` replacement, boot title check base-aware.
- `scripts/build-seo.ts` — reads VITE_SITE_BASE, composes `SITE` (origin + base) for every
  absolute URL; `BASE_END` prefixes the root-relative links in the no-JS text.
- `src/seo/pages.ts` — `onBase/homeOnBase` join the base into the directory/fallback links.
- Left alone (documented): `src/sandbox/shell.tsx` (dev-only fixture page), admin.html
  favicon (cosmetic), telemetry share-link classification (`/^\/s\//` — /s/ is 503 by design).

Build: `VITE_SITE_ORIGIN=https://spacecoastlabs.com VITE_SITE_BASE=/satellites/ npm run build`
→ strip `*.map`, `_headers`, `.assetsignore` → publish (7,500 files). Tests: same failures as
the clean tree (load-dependent 5s timeouts on this box's WSL; isolated patched == isolated clean).

## Box state (root@91.98.134.4)

- Files: `/opt/spacecoastlabs/ar/satellites` = new build. Pre-migration tree preserved at
  `/opt/spacecoastlabs/ar/satellites.bak-20261208` (rollback = swap dirs back).
- Caddyfile: satellites handle inside the main site block (root `/srv/ar` — the container
  mounts the ar subtree at /srv/ar, NOT /srv at its root; the handoff's /srv/satellites was
  wrong), site-level `handle_errors 404` scoped to /satellites/place/*, `redir /satellites`
  → `/satellites/`, subdomain block = `redir https://spacecoastlabs.com/satellites{uri} 301`.
  Backups: `Caddyfile.bak-before-satellites-subfolder-20261208` (+ keep
  `/opt/satellites/satellites.caddy` refreshed if you ever re-append).
- Edits were SAME-INODE writes + `docker exec scl-caddy caddy reload` (zero blip, no restart).
- Cache note: the site-wide `@revalidate` no-cache (defer) now EXCLUDES /satellites/assets/*
  and /satellites/places/* so the immutable header wins; textures/catalog/og revalidate with
  ETags (fine).

## Verified (HTTP, node script; plus headed-browser spot check)

All 2,089 sitemap URLs 200; landing/place/canonical/og/sitemap/robots on the base; catalog +
textures + og + favicon 200; /satellites/api/* + /s/* honest 503; missing place = 404 with
landing; dotless app path = landing; subdomain / + deep links + queries → 301 → 200;
co-tenants (main, www, maigret 401, skippertracers, mikadesk, posterofmycity, /ar/ mount) green;
browser console clean on landing + place page. Verifier lives in the SCL repo:
`.unlazy/satellites-subfolder/verify-migration.mjs` (72 checks).
