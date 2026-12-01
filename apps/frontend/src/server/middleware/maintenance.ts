import { getRequestURL, sendRedirect } from 'h3'

export default defineEventHandler((event) => {
	if (!useRuntimeConfig(event).public.maintenanceMode) return

	const url = getRequestURL(event)
	const isLegalPath = url.pathname === '/legal' || url.pathname.startsWith('/legal/')
	const isCdnDownload =
		url.hostname === 'cdn.shroudedit.com' && url.pathname.startsWith('/data/')
	if (url.pathname === '/maintenance' || isLegalPath || isCdnDownload) return

	return sendRedirect(event, '/maintenance', 302)
})
