# STATUS.md — Watched. / satellites (Space Coast Labs)

One-glance chart for Mike. The detail is in `HANDOFF-2026-11-23-deploy.md` in this folder. Evidence lives in the
scl-redesign repo under `qa-evidence/satellites-2026-11-23/`.

| | |
|---|---|
| **What it is** | Mike's fork of the MIT-licensed **"Watched."** app (watched.earth): pick any place on Earth, see every satellite that passed over it in the last 7 days and the real images they took. Live at **https://satellites.spacecoastlabs.com** since 2026-11-23. |
| **Live?** | ✅ **LIVE**, routing refined 2026-11-25. Checked in a real browser on 2026-11-25 18:38 UTC: search, passes, real satellite imagery, the SHARE sheet, place pages, and the fallback for a mistyped address all work. 0 console errors on Florida results. |
| **Cost** | **$0/month.** A static build on the existing SCL VPS behind the existing Caddy. No Cloudflare account, no Worker, no new container, no DNS change. |
| **Where the code is** | **WSL2 Ubuntu: `~/satellites`** (`\\wsl.localhost\Ubuntu\home\zel\satellites`). ⚠ The repo **cannot be checked out on Windows**: it holds two files with DOS device names (`…/s/con.txt`, `…/s/prn.txt`). Build in WSL2, never on Windows. |
| **Git** | Branch `deploy/scl-static-hosting`, 1 commit ahead of `main` (`417c9a04`, the link-preview patch). **Not pushed.** `STATUS.md` and the handoff are untracked. The clone's `origin` is the Windows folder, not GitHub: the push recipe is handoff §9, item 1. |
| **Deployed to** | `root@91.98.134.4:/opt/spacecoastlabs/ar/satellites/` — 7,500 files, 108 MB, owner `root:root`. |
| **Serving** | One block at the end of `/opt/spacecoastlabs/Caddyfile`. Recovery copy: `/opt/satellites/satellites.caddy`. ⚠ An SCL redeploy of the main site overwrites that Caddyfile and drops the block; restore with the three commands in the block's own header. |
| **Off on purpose** | `/api/*` answers an honest **503**. The live Meteosat weather-frame strip is off: it only covers Europe, Africa, the Middle East and India. A visitor in that range sees upstream's own line, "NO IMAGE JUST NOW". Everything else runs with no server: the browser pulls the imagery straight from NASA and Microsoft's Planetary Computer. |
| **Stale by design, for now** | The orbit catalog is baked in at build time. The live snapshot is from 2026-11-22 23:39 UTC and the pass times drift as it ages, until someone rebuilds (handoff §5.6). |
| **Next step (Mike's call)** | 1. Commit the docs and push the branch. 2. Say yes or no to an auto-rebuild workflow (free, but it adds a deploy key to the VPS). 3. Optional and later: the $5/month Cloudflare path for live Meteosat frames. |
