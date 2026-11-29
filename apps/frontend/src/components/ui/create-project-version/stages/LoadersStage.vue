<template>
	<div class="space-y-6">
		<LoaderPicker
			v-model="selectedLoaders"
			:loaders="availableLoaders"
			:toggle-loader="toggleLoader"
		/>

		<div v-if="selectedLoaders.length" class="space-y-1">
			<div class="flex items-center justify-between">
				<span class="font-semibold text-contrast"> Added loaders </span>
				<Button v-if="projectType !== 'modpack'" type="quiet" @click="onClearAll()">
					Clear all
				</Button>
			</div>
			<div
				class="flex flex-col gap-1.5 gap-y-4 rounded-xl border border-solid border-surface-5 p-3 py-4"
			>
				<div class="flex flex-wrap gap-2">
					<template
						v-for="loader in selectedLoaders.map((loaderName) =>
							loaders.find((loader) => loaderName === loader.name),
						)"
					>
						<TagItem
							v-if="loader"
							:key="`loader-${loader.name}`"
							:action="() => toggleLoader(loader.name)"
							class="border !border-solid border-surface-5 !transition-all hover:bg-button-bgHover hover:no-underline"
							:style="`--_color: var(--color-platform-${loader.name})`"
						>
							<component :is="getLoaderIcon(loader.name)" v-if="getLoaderIcon(loader.name)" />
							<FormattedTag :tag="loader.name" enforce-type="loader" />
							<XIcon class="text-secondary" />
						</TagItem>
					</template>
				</div>
			</div>
		</div>
		<Admonition v-if="selectedLoaders.includes('eml')" type="warning">
			{{ formatMessage(messages.emlCompatibilityWarning) }}
		</Admonition>
	</div>
</template>

<script lang="ts" setup>
import { getLoaderIcon, XIcon } from '@shroudedit/assets'
import { Admonition, Button, defineMessages, FormattedTag, TagItem, useVIntl } from '@shroudedit/ui'

import { injectManageVersionContext } from '~/providers/version/manage-version-modal'

import LoaderPicker from '../components/LoaderPicker.vue'

const generatedState = useGeneratedState()

const { formatMessage } = useVIntl()

const messages = defineMessages({
	emlCompatibilityWarning: {
		id: 'create-project-version.create-modal.stage.loaders.eml-compatibility-warning',
		defaultMessage:
			'EML mods also work with Shroudforge. Select Shroudforge too if you want this version listed for Shroudforge users.',
	},
})

const loaders = computed(() => generatedState.value.loaders)

const { draftVersion, projectType } = injectManageVersionContext()

const selectedLoaders = computed({
	get: () =>
		projectType.value === 'modpack' ? ['shroudforge'] : draftVersion.value.loaders,
	set: (selected) => {
		if (projectType.value !== 'modpack') draftVersion.value.loaders = selected
	},
})

const availableLoaders = computed(() => {
	if (projectType.value === 'modpack') {
		return loaders.value.filter((loader) => loader.name === 'shroudforge')
	}

	if (!['mod', 'schematic', 'project'].includes(projectType.value)) return []

	return loaders.value.filter((loader) =>
		loader.supported_project_types.includes(projectType.value),
	)
})

const toggleLoader = (loader: string) => {
	if (projectType.value === 'modpack') return

	if (draftVersion.value.loaders.includes(loader)) {
		draftVersion.value.loaders = draftVersion.value.loaders.filter((l) => l !== loader)
	} else {
		draftVersion.value.loaders = [...draftVersion.value.loaders, loader]
	}
}

const onClearAll = () => {
	if (projectType.value === 'modpack') return

	draftVersion.value.loaders = []
}
</script>
