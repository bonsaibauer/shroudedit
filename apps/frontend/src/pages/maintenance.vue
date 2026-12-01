<template>
	<section
		class="mx-auto flex w-full max-w-screen-xl flex-1 items-center px-6 py-12"
		aria-labelledby="maintenance-title"
	>
		<div
			class="shadow-card mx-auto w-full max-w-3xl rounded-3xl border border-divider bg-surface-2 p-8 sm:p-12 lg:p-16"
		>
			<div
				class="mb-8 grid h-14 w-14 place-items-center rounded-2xl bg-brand-highlight text-brand"
				aria-hidden="true"
			>
				<span class="text-sm font-bold tracking-wider">503</span>
			</div>
			<p class="mb-3 text-sm font-bold uppercase tracking-[0.14em] text-brand">
				{{ formatMessage(messages.status) }}
			</p>
			<h1
				id="maintenance-title"
				class="m-0 max-w-2xl text-4xl font-semibold leading-tight tracking-tight text-contrast sm:text-6xl"
			>
				{{ formatMessage(messages.title) }}
			</h1>
			<p class="mt-6 max-w-2xl text-lg leading-relaxed text-primary">
				{{ formatMessage(messages.description) }}
			</p>
			<div class="mt-8 flex flex-wrap items-center gap-5">
				<a
					href="/"
					class="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-brand px-5 font-semibold text-brand-inverted transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
				>
					{{ formatMessage(messages.retry) }}
				</a>
				<p class="m-0 text-sm text-secondary">{{ formatMessage(messages.thanks) }}</p>
			</div>
		</div>
	</section>
</template>

<script setup lang="ts">
import { defineMessages, useVIntl } from '@shroudedit/ui'

import { setResponseStatus, useRequestEvent } from '#app'

const config = useRuntimeConfig()

if (!config.public.maintenanceMode) {
	throw createError({ statusCode: 404, statusMessage: 'Page not found' })
}

const requestEvent = useRequestEvent()
if (requestEvent) setResponseStatus(requestEvent, 503)

const { formatMessage } = useVIntl()
const messages = defineMessages({
	status: { id: 'maintenance.status', defaultMessage: 'Maintenance in progress' },
	title: { id: 'maintenance.title', defaultMessage: "We'll be right back." },
	description: {
		id: 'maintenance.description',
		defaultMessage:
			'ShroudEdit is temporarily unavailable while we make some improvements. Please try again in a little while.',
	},
	retry: { id: 'maintenance.retry', defaultMessage: 'Try again' },
	thanks: { id: 'maintenance.thanks', defaultMessage: 'Thanks for your patience.' },
})

useHead({
	title: 'ShroudEdit is under maintenance',
	meta: [
		{
			name: 'description',
			content: 'ShroudEdit is temporarily unavailable while we carry out maintenance.',
		},
		{ name: 'robots', content: 'noindex, nofollow' },
	],
})
</script>
