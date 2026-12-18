const CRAWLER_FILES = ['/robots.txt', '/sitemap.xml', '/llms.txt'];

/**
 * CDN caching: served from Vercel's edge for 5 minutes, then refreshed in the background (stale for up to a day), so
 * repeat hits and crawlers never reach the server or Sanity. Cached: HTML pages without their own cache-control (the
 * layout sets a shorter one on some), the page data loaded on in-site navigation (__data.json: SvelteKit marks it
 * private, but no load reads cookies) and the files crawlers read. Only successful GETs that set no cookie.
 * @type {import('@sveltejs/kit').Handle}
 */
export async function handle({ event, resolve }) {
	// one host only: apex → www, so Google doesn't see two copies of every page
	if (event.url.hostname === 'somewhere.works') {
		return Response.redirect(`https://www.somewhere.works${event.url.pathname}${event.url.search}`, 301);
	}

	const response = await resolve(event, {
		preload: ({ type, path }) =>
			['js', 'css', 'font'].includes(type) || path.includes('/important/')
	});
	const isHtml = response.headers.get('content-type')?.startsWith('text/html') && !response.headers.has('cache-control');
	const cacheable =
		event.request.method === 'GET' &&
		response.status === 200 &&
		!response.headers.has('set-cookie') &&
		(isHtml || event.isDataRequest || CRAWLER_FILES.includes(event.url.pathname));
	if (cacheable) response.headers.set('Cache-Control', 'public, max-age=0, s-maxage=300, stale-while-revalidate=86400');

	return response;
}
