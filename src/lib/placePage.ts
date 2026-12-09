/**
 * Place pages: /place/<slug>, one static HTML file per well-known place, written at build time (src/seo/,
 * scripts/build-seo.ts). Each is the app's own index.html with that place's title, description and canonical link in
 * the head, and the place itself in a JSON script, so a search engine gets a page per place and a visitor lands
 * straight on that place's results.
 *
 * This module is what the app knows about them: the place a page was built for, and which address shows what is on
 * screen. The place travels in the page because the app has no list of places to look a slug up in (the list is
 * ~2,000 rows; the first screen never needs it).
 *
 * The address keeps the page's own path while its place is on screen, so a link copied from the address bar is the
 * page search engines know. Any other place is `/?q=…`, as ever, and the landing is `/`.
 *
 * Dependency-free: the globe's texture preloader and the back stack read it before the app starts, and the page
 * generator runs it under Node.
 */

/** Where place pages live: `/place` is the list of them, `/place/<slug>` a page. */
export const PLACE_PREFIX = '/place'
/** The id of a place page's `<script type="application/json">`. */
export const PLACE_PAGE_ID = 'place-page'

/**
 * Deploy base for a subfolder install (spacecoastlabs.com/satellites/): vite writes the configured
 * base into import.meta.env.BASE_URL at build time ('/' at the origin root), and plain Node (build-seo,
 * the page generator, the tests) sees undefined, which means the root. Read per call so tests can
 * stub it (vi.stubEnv) instead of freezing it at module load.
 */
const rawBase = (): string => ((import.meta as any).env?.BASE_URL as string | undefined) ?? '/'

/** The base with a trailing slash ('/satellites/'), or '/' at the origin root: the prefix every app-owned address lives under. */
export const siteBase = (): string => {
  const b = rawBase()
  if (b === '/' || b === '') return '/'
  return b.endsWith('/') ? b : `${b}/`
}

/** The base without a trailing slash ('/satellites'), or '/' at the origin root. */
export const siteBaseDir = (): string => {
  const b = siteBase()
  return b === '/' ? '/' : b.slice(0, -1)
}

/** `path` (app-owned, root-relative like '/place/x') moved onto the base: '/satellites/place/x'. */
export const withBase = (path: string): string => {
  const b = siteBaseDir()
  return b === '/' ? path : `${b}${path}`
}

/** `pathname` with the deploy base stripped: the app parses '/satellites/place/x' as '/place/x'. */
export const stripBase = (pathname: string): string => {
  const b = siteBaseDir()
  return b !== '/' && pathname.startsWith(b) ? pathname.slice(b.length) || '/' : pathname
}





/** The <title> of the landing, and of every address that is not a place's. index.html says the same (src/seo/pages.test.ts). */
export const HOME_TITLE = 'Watched · See every satellite that passed over you this week'
export const HOME_DESCRIPTION =
  'Enter any place on Earth. See every satellite that passed over it in the last 7 days, and the actual pictures they took. Free, no sign-up.'

/** A place's <title>: the name first (a tab, a search result), then what the page holds. */
export const pageTitle = (label: string) => `${label}: this week’s satellite images and passes · Watched`

export interface PagePlace {
  /** The page's own path, `/place/<slug>` */
  path: string
  label: string
  sublabel?: string
  lat: number
  lon: number
  /** ISO 3166-1 alpha-2, lowercase */
  cc?: string
  /**
   * 'feature' on a landmark's page: the app names it as a search for it does, as a landmark (a language's name for the
   * White House, not for a town called White House: src/imagery/exonyms.ts). Unset: a city.
   */
  kind?: 'feature'
}

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/** Whether `pathname` is a place page's (or the list's): an address the app never writes a search onto. The deploy base is stripped first: '/satellites/place/x' is a place page's. */
export const isPlacePath = (pathname: string) => {
  const p = stripBase(pathname)
  return p === PLACE_PREFIX || p.startsWith(`${PLACE_PREFIX}/`)
}

/** The place in a page's JSON script, checked field by field (the file is ours, but a cached copy may be older). */
export function parsePagePlace(json: string | null | undefined): PagePlace | undefined {
  if (!json) return undefined
  let v: unknown
  try {
    v = JSON.parse(json)
  } catch {
    return undefined
  }
  if (!v || typeof v !== 'object') return undefined
  const o = v as Record<string, unknown>
  const { path, label, sublabel, lat, lon, cc, kind } = o
  if (typeof path !== 'string' || !path.startsWith(`${PLACE_PREFIX}/`) || !SLUG.test(path.slice(PLACE_PREFIX.length + 1))) return undefined
  if (typeof label !== 'string' || !label.trim()) return undefined
  if (typeof lat !== 'number' || typeof lon !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return undefined
  return {
    path,
    label,
    sublabel: typeof sublabel === 'string' && sublabel.trim() ? sublabel : undefined,
    lat,
    lon,
    cc: typeof cc === 'string' && /^[a-z]{2}$/.test(cc) ? cc : undefined,
    kind: kind === 'feature' ? kind : undefined,
  }
}

/** The browser's document and address, when there is one. Named here, not as globals: Node compiles this file too. */
const browser = globalThis as { document?: { getElementById(id: string): { textContent: string | null } | null }; location?: { pathname: string } }

let read: PagePlace | null | undefined

/** The place this document was built for, if it is a place page. Read once: the script never changes. */
export function pagePlace(): PagePlace | undefined {
  if (read === undefined) read = parsePagePlace(browser.document?.getElementById(PLACE_PAGE_ID)?.textContent) ?? null
  return read ?? undefined
}

/**
 * The page's place when the address is still the page's own: what a load of /place/<slug> opens. A `?q=` or `?s=`
 * on the same address asks for something else and wins (src/app/links.ts).
 */
export function bootPlace(pathname: string = browser.location?.pathname ?? ''): PagePlace | undefined {
  const page = pagePlace()
  const p = stripBase(pathname)
  return page && p === page.path ? page : undefined
}

/** A place as the app holds it: `canonicalLabel` is a curated place's English name while another language shows it. */
export interface NamedSpot {
  label: string
  canonicalLabel?: string
  lat: number
  lon: number
}

/** The name a link, a page and the usage stats know a place by: its English one. */
const englishLabel = (place: NamedSpot) => place.canonicalLabel ?? place.label

/** Whether `place` is the one the page was built for: same name (in English, whatever language shows it), same point. */
export function isPagePlace(place: NamedSpot, page: PagePlace | undefined): page is PagePlace {
  return !!page && englishLabel(place) === page.label && place.lat === page.lat && place.lon === page.lon
}

/**
 * The path a search or the landing is written onto: the one the visitor is on, except a place page's, which names
 * one place only.
 */
export const homePath = (pathname: string) => (isPlacePath(pathname) ? siteBase() : pathname)

/**
 * The query that names `place` (with `passId` open): `q=<lat>,<lon>&n=<label>[&p=<passId>]`. Coordinates are rounded
 * to 3 decimals (~110 m): people copy the address bar far more often than they press Share, and it must not leak a
 * precise location (the share card promises ~1 km). The name is the English one, so a link never carries its
 * sender's language.
 */
export function placeQuery(place: NamedSpot, passId?: string): string {
  const p = new URLSearchParams()
  p.set('q', `${place.lat.toFixed(3)},${place.lon.toFixed(3)}`)
  p.set('n', englishLabel(place))
  if (passId) p.set('p', passId)
  return p.toString()
}

/** The address for `place` on screen (with `passId` open). A place page's own place needs no query: its path names it. */
export function addressOf(place: NamedSpot, passId: string | undefined, page: PagePlace | undefined, pathname: string): string {
  if (isPagePlace(place, page))
    return passId ? `${withBase(page.path)}?${new URLSearchParams({ p: passId }).toString()}` : withBase(page.path)
  return `${homePath(pathname)}?${placeQuery(place, passId)}`
}

/** Whether a load of this address opens straight onto results: a `?q=` or `?s=` link, or a place page. */
export function opensOnResults(pathname: string, search: string): boolean {
  if (/[?&](q|s)=/.test(search)) return pathname === '/' || isPlacePath(pathname)
  return !!bootPlace(pathname)
}
