# HANDOFF — satellites.spacecoastlabs.com (deployed 2026-11-23, routing refined 2026-11-25)

Written for whoever picks this up next. All times are UTC. Read this before touching anything.

> **Where things stand, in one paragraph.** The app is LIVE at https://satellites.spacecoastlabs.com and was
> verified in a real browser on 2026-11-25 at 18:38 UTC. It costs $0/month: a static build served by the Caddy that
> was already running on the Space Coast Labs VPS. One block was added to a shared, live Caddyfile. One local commit
> sits on branch `deploy/scl-static-hosting` in the WSL2 clone and has NOT been pushed. The unfinished business is
> §9. claude-mem was down for this whole session (provider allowance exhausted), so this file and `STATUS.md` are
> the only record of it.

## 1. What happened

| When (UTC) | What |
|---|---|
| 2026-11-23 10:43 | Mike asked to install `Zelray/satellites` at satellites.spacecoastlabs.com. That session cloned the repo, hit a Windows checkout failure, and dispatched two opposing-brief specialists (cheapest hosting vs deployment risk). A provider rate limit (429) killed both before they produced verdicts; the parent session died mid-DNS-check. **Nothing was decided.** |
| 2026-11-23 16:00–17:25 | Resumed in a new session. The debate was re-run as a 6-agent workflow (3 evidence, 2 advocates, 1 judge; 32 min). Mike approved publishing to the live box. Build in WSL2, one source patch, 1,190 tests green, the Caddy block tested route by route in a throwaway container, deployed 17:23. |
| 2026-11-25 04:31 | Refinement: the block was replaced so paths with no file of their own behave as they do upstream (§5.4); the 75 source maps that Cloudflare never publishes were removed; ownership set to root:root like the neighbouring sites. |
| 2026-11-25 18:38 | Browser evidence probe (§7, §8). Provider rate limits interrupted the work three times along the way. |

**The decision** (the judge's verdict is kept verbatim in `docs/verdict-satellites.md` of the scl-redesign repo):
ship the static build on the existing VPS. $0, no DNS change, no new container. The one feature that needs a
server, the live Meteosat weather frames, covers Europe, Africa, the Middle East and India, which is the wrong
hemisphere for a Florida consultancy. Cloudflare cannot host it for free: the frame cache writes about 16,800 tiles
a day against the free tier's 1,000, and the free tier's 10 ms CPU limit kills the card renderer. So the real
choice was "$0 on the box" against "$5/month for a European weather strip".

## 2. The repo, and where the working copy is

- **Upstream:** "Watched." (watched.earth), MIT licensed, by @armaangupt0. **Mike's fork:** `Zelray/satellites`.
- **Stack:** Vite + React 19 + three.js single-page app. Upstream, a Cloudflare Worker (`worker/index.ts`) serves
  `dist/` and the `api/` handlers; Cloudflare KV (`GEO_FRAMES`) holds Meteosat frames; a `* * * * *` cron refreshes
  them; satori + harfbuzz draw the share cards; Supabase is optional. `docs/SELF-HOSTING.md` is upstream's guide.
- **The working copy is WSL2: `~/satellites`** (`\\wsl.localhost\Ubuntu\home\zel\satellites`).

### The repo cannot be checked out on Windows

Two tracked paths are DOS device names, which Windows refuses to create:

```
public/places/202611121945/s/con.txt
public/places/202611121945/s/prn.txt
```

`git checkout` dies on them and the working tree comes up empty, with every file staged as deleted. The history is
intact. `C:\Users\anon\anti-projects\~scl-redesign\satellites` is exactly that artefact: **never run `git commit`
there** (it would record the deletion of the whole repo). Build in WSL2, never on Windows.

### Git state (WSL clone)

```
branch:  deploy/scl-static-hosting   (1 commit ahead of main: 417c9a04, the og:image patch, §4)
origin:  /mnt/c/Users/anon/anti-projects/~scl-redesign/satellites    <- the Windows folder, NOT GitHub
untracked: STATUS.md, HANDOFF-2026-11-23-deploy.md
```

The clone was made from the Windows folder, so no GitHub credentials were needed. WSL has no SSH key of its own
(`~/.ssh` holds only `known_hosts`), so `ssh`/`scp` to the VPS run from Windows. The push recipe is in §9.

## 3. The build

```bash
cd ~/satellites
export VITE_SITE_ORIGIN=https://satellites.spacecoastlabs.com
npm ci --no-audit --no-fund     # 224 packages, about 6 s
npm run build                   # tsc -b && vite build && vite build -c vite.admin.config.ts && tsx scripts/build-seo.ts
npm test                        # vitest: 1,190 tests in 98 files, about 28 s
```

- Node in WSL is v20.20.0. Only `wrangler` asks for Node 22 or newer, and it is not used here.
- `VITE_SITE_ORIGIN` is the site's origin at build time (canonical links, og tags, sitemap). It defaults to
  `https://www.watched.earth`, so a fork must set it or every page names the upstream site.
- Full build output: 7,577 files, 122 MB, 2,087 place pages (155 landmarks, 1,932 cities), 2,089 sitemap URLs.

## 4. The one source change (commit `417c9a04`)

**Problem.** Upstream, every place page's `og:image` and `twitter:image` point at a runtime URL, `/api/og?…`.
A static host has no `/api/og`, so all 2,087 place pages would unfurl with a broken preview image.

**Fix.** Place pages point at the bundled card, `/og-default.png`, which is what the home page already did, and
carry the matching type `image/png` (upstream's `image/jpeg` was wrong for a PNG file).

- `scripts/build-seo.ts`: the `social` factory now uses `${origin}/og-default.png`. The `placeCardUrl` import is
  gone because this change orphaned it.
- `src/seo/pages.ts`: `PlaceSocial` gained an optional `imageType`; `placeMeta` uses `social.imageType ?? 'image/jpeg'`,
  so upstream's Cloudflare path is unchanged.
- The alt text was deliberately left alone. It already says the card is "a real Sentinel-2 satellite photograph of
  Palm Jumeirah, Dubai", which is true of the default plate and is not a claim about the place.

**Verified:** `npx tsc -b` clean; `npm test` 1,190 passed; the built pages contain 0 references to `/api/og`.

## 5. The deployment

### 5.1 Files on the box

```
/opt/spacecoastlabs/ar/satellites/     7,500 files, 108 MB, owner root:root
```

`/opt/spacecoastlabs/ar` is bind-mounted read-only at `/srv/ar` inside the running `scl-caddy` container
(`caddy:2-alpine`), which serves about 20 other SCL sites from the same mount. No container, volume or restart
was needed. The Caddyfile is bind-mounted the same way: `/opt/spacecoastlabs/Caddyfile` is `/etc/caddy/Caddyfile`.

### 5.2 The published set is smaller than `dist/`

Upstream never uploads some of what the build writes (`dist/.assetsignore`: "Source maps: built for debugging,
never published"), and Cloudflare consumes its `_headers` file instead of serving it. So these are removed from the
box and must be excluded from every rebuild: `*.map` (75 files, 14.7 MB), `_headers`, `.assetsignore`.

### 5.3 The Caddy block

Verbatim from `/opt/satellites/satellites.caddy` on the box, as it stands since 2026-11-25 04:31 UTC. The same
text is the last block of `/opt/spacecoastlabs/Caddyfile` (its comment header starts at line 807 of 918). One note
on the header's own words: "routing refined the same day" is off by two days; the refinement was 2026-11-25.

```caddy
# Watched. / satellites — the satellite pass + imagery app (Mike's fork of watched.earth),
# served as the static build. Deployed 2026-11-23; routing refined the same day to match the
# Worker it replaced (worker/router.ts): dotless paths fall back to the app, and a place with no
# page gets the app as a 404.
#
# Host files:  /opt/spacecoastlabs/ar/satellites
# In Caddy:    /srv/ar/satellites  (the existing read-only /srv/ar bind mount —
#              no container recreation was needed for this deploy)
# DNS:         satellites.spacecoastlabs.com A -> 91.98.134.4 (already existed)
# TLS:         Caddy obtains the certificate automatically on reload
#
# The app is a Vite/React SPA with a Cloudflare Worker behind it upstream. This
# deployment serves only the built files: no /api, no share pages, no Meteosat
# frame cache. The place pages are static HTML the build wrote (2,087 of them).
#
# Published set = dist/ minus what wrangler never uploads (dist/.assetsignore: *.map) minus
# Cloudflare's own control files (_headers, .assetsignore). Rebuilds must strip the same files.
#
# RECOVERY: a git-archive redeploy of the Space Coast Labs app overwrites
# /opt/spacecoastlabs/Caddyfile and drops appended blocks. Restore with:
#   cat /opt/satellites/satellites.caddy >> /opt/spacecoastlabs/Caddyfile
#   docker exec scl-caddy caddy validate --config /etc/caddy/Caddyfile
#   docker exec scl-caddy caddy reload --config /etc/caddy/Caddyfile
# (Same pattern as /opt/cutler/cutler.caddy and /opt/lawraga/lawraga.caddy.)
# To REPLACE the block, write the new file in place (cat new > Caddyfile): the container
# bind-mounts the file itself, so an editor that swaps the inode leaves Caddy on the old text.

satellites.spacecoastlabs.com {
    root * /srv/ar/satellites

    # The app's own security headers (public/_headers in the build).
    header {
        X-Content-Type-Options "nosniff"
        Referrer-Policy "strict-origin-when-cross-origin"
        Permissions-Policy "geolocation=(self), camera=(), microphone=(), payment=(), usb=()"
        Strict-Transport-Security "max-age=63072000"
    }

    # The admin page is a management tool, not a page for the public.
    @admin path /admin /admin.html
    header @admin {
        X-Robots-Tag "noindex, nofollow"
        X-Frame-Options "DENY"
        Cache-Control "no-cache"
    }

    # The build names these with a content hash, so a browser can keep them for a year.
    @immutable path /assets/* /places/*
    header @immutable {
        Cache-Control "public, max-age=31536000, immutable"
    }

    @textures path /textures/*
    header @textures {
        Cache-Control "public, max-age=86400, stale-while-revalidate=604800"
    }

    @catalog path /data/catalog.json /data/catalog-names.json
    header @catalog {
        Cache-Control "public, max-age=600, s-maxage=3600, stale-while-revalidate=86400"
    }

    @og path /og-default.png
    header @og {
        Cache-Control "public, max-age=86400, s-maxage=604800"
    }

    # This deployment has no Worker behind it: no live API, no share pages, no
    # weather-frame cache. Say so plainly rather than pretending.
    @noBackend path /api/* /s/*
    handle @noBackend {
        respond "This deployment serves the satellite app as static files: no live API, no share pages, no live weather-frame cache." 503
    }

    # The place pages: /place/<slug> is the file place/<slug>.html, and /place is
    # place.html. Caddy does not try a .html suffix on its own, so name it here.
    # The list comes first: /place/ also matches /place/*, and it is the list.
    @placeList path /place /place/
    rewrite @placeList /place.html

    @placeSlug path /place/*
    rewrite @placeSlug {http.request.uri.path}.html

    # The admin page: /admin is the file admin.html.
    @adminFile path /admin
    rewrite @adminFile {http.request.uri.path}.html

    # Any other path with no dot and no file of its own is the app's: the Worker answers it
    # with the landing (worker/router.ts, APP_PATH) and the app reads its query string.
    @appPath {
        not path /api/* /s/* /place/*
        not path_regexp hasDot \.
        not file {path}
    }
    rewrite @appPath /index.html

    encode zstd gzip
    file_server

    # A place with no page gets the landing as a 404 (worker/router.ts, placePage): a mistyped
    # or retired address can still search, and a search engine drops the address instead of
    # filing the landing under it. Any other missing file keeps Caddy's plain 404.
    # The handle block is matched before the rewrite runs (after it the path is /index.html).
    handle_errors 404 {
        handle /place/* {
            rewrite * /index.html
            file_server {
                status 404
            }
        }
    }
}
```

### 5.4 How the block maps to the Worker it replaces

| Request | Upstream (`worker/router.ts`) | Here |
|---|---|---|
| `/` (with any query string) | the app | the app, 200 |
| `/place`, `/place/` | the list page | `place.html`, 200 |
| `/place/<slug>` | the static page; no page: the app, as a 404 | same: the file, or the app as a 404 |
| `/place/<slug>.html`, `/place/<slug>/` | 308 to the clean address | 404 with the app. **A deviation.** Nothing links to these forms; the sitemap uses clean addresses |
| any other path with no dot and no file | the app, 200 | the app, 200 |
| `/api/*`, `/s/*` | the handlers | **503**, with a one-sentence explanation |
| a missing file | 404 "Not found" | Caddy's plain 404 |
| a missing file under `/assets/` or `/places/` | 404, cached as immutable | same (the immutable header applies) |
| security and cache headers | `public/_headers` | the `header` directives |
| `_headers`, `.assetsignore`, `*.map` | never served | not on the box |

### 5.5 Replace, restore, roll back

The container bind-mounts the Caddyfile itself, so edit it **in place**. `cat block >> file` and
`cat new > file` keep the file's inode; `sed -i` and most editors swap it, and Caddy keeps reading the old text.

```bash
# After an SCL redeploy dropped the block (a git-archive redeploy of the SCL app overwrites the Caddyfile):
cat /opt/satellites/satellites.caddy >> /opt/spacecoastlabs/Caddyfile
docker exec scl-caddy caddy validate --config /etc/caddy/Caddyfile     # must say "Valid configuration"
docker exec scl-caddy caddy reload --config /etc/caddy/Caddyfile

# To change the block: keep everything above its header, append the new file, write in place, validate, reload.
START=$(grep -n -m1 '^# Watched. / satellites' /opt/spacecoastlabs/Caddyfile | cut -d: -f1)
cp -p /opt/spacecoastlabs/Caddyfile /opt/spacecoastlabs/Caddyfile.bak-$(date +%Y%m%d-%H%M%S)
{ head -n $((START - 1)) /opt/spacecoastlabs/Caddyfile; cat /path/to/new-block.caddy; } > /tmp/Caddyfile.new
cat /tmp/Caddyfile.new > /opt/spacecoastlabs/Caddyfile        # in place
cp /path/to/new-block.caddy /opt/satellites/satellites.caddy  # the recovery copy
docker exec scl-caddy caddy validate --config /etc/caddy/Caddyfile && docker exec scl-caddy caddy reload --config /etc/caddy/Caddyfile

# To remove the site: delete the block from the Caddyfile (or restore a backup, in place), validate, reload,
# then: rm -rf /opt/spacecoastlabs/ar/satellites
```

Backups on the box:

```
/opt/spacecoastlabs/Caddyfile.bak-before-satellites-20261123-172327      the file before satellites existed
/opt/spacecoastlabs/Caddyfile.bak-before-satellites-v2-20261125-043116   before the refinement
/opt/satellites/satellites.caddy.v1-20261125-043116                      the first version of the block
```

The first 34,194 bytes of the live Caddyfile (everything above the satellites header) were compared with the
pre-satellites backup after the refinement and are identical. Every other site's block is untouched.

### 5.6 Rebuild and republish

The orbit catalog is baked in at build time, so pass lists age until the next rebuild (§9, item 2).

```bash
# WSL: build, and package WITHOUT the files upstream never publishes
cd ~/satellites && npm ci --no-audit --no-fund && VITE_SITE_ORIGIN=https://satellites.spacecoastlabs.com npm run build
tar -czf ~/satellites-dist.tar.gz --exclude='*.map' --exclude=_headers --exclude=.assetsignore -C dist .

# Windows (PowerShell): copy it across, then upload
Copy-Item "\\wsl.localhost\Ubuntu\home\zel\satellites-dist.tar.gz" "$env:TEMP\" -Force
scp "$env:TEMP\satellites-dist.tar.gz" root@91.98.134.4:/tmp/
Remove-Item "$env:TEMP\satellites-dist.tar.gz"

# On the box. --no-same-owner: extracted as root without it, the files came out owned by uid 1000
# (the "openchart" account on this box), which is the WSL user's id from inside the tarball.
cd /opt/spacecoastlabs/ar
rm -rf satellites.new && mkdir satellites.new
tar --no-same-owner -xzf /tmp/satellites-dist.tar.gz -C satellites.new && chmod -R a+rX satellites.new
mv satellites satellites.old && mv satellites.new satellites
rm -rf satellites.old /tmp/satellites-dist.tar.gz
# No Caddy reload: the directory is read from the bind mount on each request.
```

## 6. Caddy lessons, each one verified in a throwaway container on this box

Test configs in a separate `caddy:2-alpine` container on another port first. `docker run --rm -d --name caddytest
-v /tmp/sattest:/srv/test:ro -v /tmp/sattest/Caddyfile:/etc/caddy/Caddyfile:ro caddy:2-alpine`, then remove it.

1. Caddy does **not** try a `.html` suffix on its own. `/place/paris` is a 404 until something names `paris.html`.
2. What works: `rewrite @m {http.request.uri.path}.html`. The status and the content type come out right.
3. `path_regexp` with `rewrite @m /place/{slug}.html` gave a 404. The placeholder was wrong on my side (a capture
   is `{re.<name>.1}`); I did not come back to test the right form, so treat `{re.*}` as untested here.
4. A matcher `path /place/*` + `file { try_files {path} {path}.html }` with `rewrite @m {file.matchers.0}` is
   worse than a 404: when no file matches, the rewrite target is empty and Caddy serves **the landing page under a
   place address, with status 200**. It looks like it works.
5. A symlink `place/paris -> paris.html` is served with **no Content-Type**.
6. `/place/` also matches `/place/*`. Put the list rewrite first.
7. In `handle_errors`, wrap the rewrite and the file server in `handle /place/* { … }`. A matcher on `file_server`
   is evaluated after the rewrite, when the path is already `/index.html`, so it never matches.
8. busybox `wget` in the alpine image drops the body of every 4xx and 5xx answer. Read raw responses with `nc`:
   `printf 'GET /api/og HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n' | nc localhost 38080`.
9. Check `caddy validate`'s own exit code. Piping it into `tail` hides a failure behind tail's exit code.
10. `tar -x` run as root keeps the owner stored in the archive. Use `--no-same-owner` (§5.6).

## 7. What is off, and what a visitor sees

Measured by `qa-evidence/satellites-2026-11-23/probe.mjs` (scl-redesign repo) at 2026-11-25 18:38 UTC, in a
separate headless Chrome. Raw output: `probe-results.json` beside it, with six screenshots.

| What | Result |
|---|---|
| Results for Cape Canaveral (`/?q=28.489,-80.578&n=Cape+Canaveral`) | 200. "In the last 7 days, 263 satellites watched Cape Canaveral." 7 of 7 images decoded. 0 console errors, 0 failed requests, **0 calls to `/api`**. |
| The place page `/place/cape-canaveral` | 200, opens straight onto the same results, 0 console errors. |
| **SHARE** | Opens "SHARE THIS WEEK" with a drawn card and Post to X / Copy link / Copy image / Save PNG. The link is a deep link on this site: `https://satellites.spacecoastlabs.com/?q=…&n=Cape+Canaveral&sv=…` (no `/s/` id), so it works. The card's text ends "via @armaangupt0": upstream's own credit. |
| A mistyped address, `/place/nowhere` | **HTTP 404**, and the app boots on it: the landing and the search box. |
| `/how-it-works` (a path with no file) | 200, the app boots. |
| Paris, inside the Meteosat range | 200. "In the last 7 days, 229 satellites watched Paris." 6 of 6 images decoded. The two Meteosat rows read **"NO IMAGE JUST NOW"**, which is upstream's own empty state. `/api/geo-frames` answered 503 twice (the app retries once), so devtools shows two 503 lines. A visitor sees the sentence, not the error. |

Read in the source, not exercised by the probe:

- **Landsat crops.** The sharper crop comes from `/api/pan`; `src/imagery/pixels.ts` drops a failed one and shows the
  ordinary image. The probe's "Detailed" filter made no `/api` call this week, so this path is untested live.
- **Telemetry.** The app posts to `/api/e` only from `watched.earth` (`PRODUCTION_HOSTS` in `src/lib/telemetry.ts`),
  so this deployment sends no analytics anywhere.
- **Share storage.** Shares are stored only when `VITE_SUPABASE_URL` is set at build time. It is not, so no share id
  is ever created and no `/s/` link can be handed out.
- **`admin.html`** ships, is `noindex`, and calls no `/api` route. It is inert without a backend.

## 8. Receipts

Live route battery, run from the Windows machine by curl after the refinement. Full output is saved as
`qa-evidence/satellites-2026-11-23/live-route-battery.txt` in the scl-redesign repo.

```text
# live route battery - https://satellites.spacecoastlabs.com - 2026-11-28 11:06 UTC, curl from the Windows machine
# expected = what the deployed Caddy block is meant to do; MISMATCH = it did something else

METHOD PATH                                              EXP GOT CONTENT-TYPE                   BYTES VERDICT
GET    /                                                      200 200 text/html; charset=utf-8        28400 ok
GET    /?q=28.489,-80.578&n=Cape+Canaveral                    200 200 text/html; charset=utf-8        28400 ok
GET    /place                                                 200 200 text/html; charset=utf-8       116513 ok
GET    /place/                                                200 200 text/html; charset=utf-8       116513 ok
GET    /place/cape-canaveral                                  200 200 text/html; charset=utf-8        27715 ok
GET    /place/eiffel-tower                                    200 200 text/html; charset=utf-8        27621 ok
GET    /place/nowhere                                         404 404 text/html; charset=utf-8        28400 ok
GET    /place/paris.html                                      404 404 text/html; charset=utf-8        28400 ok
GET    /foo                                                   200 200 text/html; charset=utf-8        28400 ok
GET    /how-it-works                                          200 200 text/html; charset=utf-8        28400 ok
GET    /missing.png                                           404 404                                     0 ok
GET    /assets/globe-nNYHfVfA.js.map                          404 404                                     0 ok
GET    /.assetsignore                                         404 404                                     0 ok
GET    /robots.txt                                            200 200 text/plain; charset=utf-8          83 ok
GET    /sitemap.xml                                           200 200 text/xml; charset=utf-8        158547 ok
GET    /og-default.png                                        200 200 image/png                      246434 ok
GET    /admin                                                 200 200 text/html; charset=utf-8          647 ok
GET    /assets/globe-nNYHfVfA.js                              200 200 text/javascript; charset=utf-8 1209728 ok
GET    /assets/Hud-DQkE9s4C.css                               200 200 text/css; charset=utf-8          8420 ok
GET    /data/catalog.json                                     200 200 application/json               1560350 ok
GET    /places/202611121945/l.txt                             200 200 text/plain; charset=utf-8       10291 ok
GET    /textures/earth-night-4k.webp                          200 200 image/webp                     271280 ok
GET    /favicon.svg                                           200 200 image/svg+xml                     319 ok
GET    /api/og                                                503 503 text/plain; charset=utf-8         115 ok
GET    /api/geo                                               503 503 text/plain; charset=utf-8         115 ok
GET    /api/geo-frames                                        503 503 text/plain; charset=utf-8         115 ok
GET    /api/pan                                               503 503 text/plain; charset=utf-8         115 ok
GET    /api/e                                                 503 503 text/plain; charset=utf-8         115 ok
GET    /api/s                                                 503 503 text/plain; charset=utf-8         115 ok
GET    /s/abc                                                 503 503 text/plain; charset=utf-8         115 ok

--- bodies ---
/place/nowhere: 404, has the app root = True, has place data = False, identical to /index.html = True
/api/og body: This deployment serves the satellite app as static files: no live API, no share pages, no live weather-frame cache.
place page og:image = https://satellites.spacecoastlabs.com/og-default.png  (type: image/png)

--- headers ---
Alt-Svc: h3=":443"; ma=2592000
Permissions-Policy: geolocation=(self), camera=(), microphone=(), payment=(), usb=()
Referrer-Policy: strict-origin-when-cross-origin
Strict-Transport-Security: max-age=63072000
X-Content-Type-Options: nosniff
admin: Cache-Control: no-cache X-Robots-Tag: noindex, nofollow
hashed asset: Cache-Control: public, max-age=31536000, immutable

--- everything else on the box, and the mail record ---
//spacecoastlabs.com  200
//www.spacecoastlabs.com  200
//spacecoastlabs.com  200
//spacecoastlabs.com  200
//spacecoastlabs.com  200
//spacecoastlabs.com  200
//cutler.spacecoastlabs.com  200
//lawraga.com  200
MX spacecoastlabs.com -> smtp.google.com

mismatches: 0 of 30
```

Also checked on 2026-11-25: `spacecoastlabs.com`, `www`, `/about-us`, `/ai-agents`, `/law-firms`, `/blog` all 200;
`cutler.spacecoastlabs.com` and `lawraga.com` 200; MX still `smtp.google.com`; `Alt-Svc: h3=":443"` announced on
both satellites and the main site. The certificate is Let's Encrypt, `CN=satellites.spacecoastlabs.com`,
issued 2026-11-23, expires 2027-02-21, renewed by Caddy. The box has not rebooted (uptime 62 days).

Right after the 04:31 reload Caddy logged four `setting HTTP/3 Alt-Svc header` errors, all within five seconds and
none since. They came from the graceful hand-off of open connections during the reload, not from the block.

## 9. Open items (Mike's calls)

1. **Commit the docs and push the branch.** `STATUS.md` and this file are untracked; the patch commit is local only.
   Push from the Windows clone, which has the GitHub remote and the credentials. A fetch there updates refs only,
   so it never touches the broken working tree:
   ```powershell
   $w = "C:\Users\anon\anti-projects\~scl-redesign\satellites"
   git -C $w fetch "\\wsl.localhost\Ubuntu\home\zel\satellites" deploy/scl-static-hosting:refs/heads/deploy/scl-static-hosting
   git -C $w push origin deploy/scl-static-hosting
   ```
   Commit the two docs on the branch in WSL first if they should travel with it. Untested end to end: the push may
   prompt for GitHub credentials.
2. **Rebuilds are manual.** The catalog snapshot on the live site is from 2026-11-22 23:39 UTC. Pass times are
   computed from it, so they drift as it ages. The clean fix is a GitHub Actions workflow that builds on every push
   to `main` and ships the tarball to the box with a deploy key. It is free inside GitHub's minutes, but it puts a
   key in the VPS's `authorized_keys`, so it needs Mike's yes. Until then, §5.6 by hand.
3. **Optional, later: the $5/month Cloudflare path**, only if live Meteosat frames ever matter. Workers Paid is $5
   base, about $7 with the cache and CPU headroom. It needs the parked `spacecoastlabs.net` (GoDaddy, no mail) as a
   DNS anchor and one CNAME change at name.com.
4. **Optional: one sentence in the app** saying the live weather-frame strip is off in this deployment. It is a
   copy change in `src/`, so it widens the fork's distance from upstream. The honest 503 and the "NO IMAGE JUST
   NOW" line already say it; the judge left this to Mike.
5. **The Windows clone** at `C:\Users\anon\anti-projects\~scl-redesign\satellites` is an empty-tree artefact. Delete
   it once the branch is pushed (item 1), or leave it. Not deleted here.
6. **For the SCL website project:** add `satellites.spacecoastlabs.com` to its post-deploy co-tenant checks, so a
   dropped Caddy block is caught by the next SCL deploy rather than by a visitor.

## 10. Notes for the SCL website project (scl-redesign)

- An SCL redeploy overwrites `/opt/spacecoastlabs/Caddyfile` and drops every appended block, this one included.
  Recovery is the three commands at the top of §5.5.
- The SCL docs claimed `spacecoastlabs.com` had no MX record. It has one: `smtp.google.com` (Google Workspace),
  checked at name.com's own name servers. Corrected on 2026-11-23 in that project's `CLAUDE.md`, continuation guide,
  `docs/qa-rebuild.md` and `STATUS.md`. Whether `info@` is a live mailbox in that Workspace is still unverified.
