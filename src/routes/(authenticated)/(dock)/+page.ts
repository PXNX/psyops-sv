// Not seeded into the prerender crawl: hooks.server.ts redirects `/` to
// /chronicle, and the crawler records that as a redirect stub for the root
// instead of a prerendered snapshot of this dashboard.
export const prerender = false;
