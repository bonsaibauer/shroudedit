export default defineNuxtRouteMiddleware((to) => {
	const isLegalPath = to.path === '/legal' || to.path.startsWith('/legal/')
	if (!useRuntimeConfig().public.maintenanceMode || to.path === '/maintenance' || isLegalPath)
		return

	return navigateTo('/maintenance', { replace: true })
})
