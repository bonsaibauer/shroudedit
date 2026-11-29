<template>
	<Tabs
		v-if="editingVersion"
		value="add-files"
		:tabs="editTabs"
		class="mb-5 border border-solid border-surface-5 !shadow-none !drop-shadow-none"
		@change="setEditTab"
	/>
	<div class="flex w-full flex-col gap-4">
		<template
			v-if="handlingNewFiles || !(filesToAdd.length || draftVersion.existing_files?.length)"
		>
			<DropzoneFileInput
				:aria-label="formatMessage(messages.uploadFileAriaLabel)"
				:multiple="projectType !== 'modpack'"
				:accept="acceptFileFromProjectType(projectType)"
				:max-size="MAX_VERSION_FILE_SIZE_BYTES"
				:primary-prompt="
					formatMessage(
						projectType === 'modpack'
							? messages.uploadModpackPrompt
							: messages.uploadPrimaryPrompt,
					)
				"
				:secondary-prompt="formatMessage(messages.uploadSecondaryPrompt)"
				@change="handleNewFiles"
			/>
		</template>

		<template v-else>
			<div class="flex flex-col gap-2">
				<span class="text-base font-semibold text-contrast">{{
					formatMessage(messages.primaryFileLabel)
				}}</span>
				<div class="flex flex-col gap-2.5">
					<VersionFileRow
						v-if="primaryFile"
						:key="primaryFile.name"
						:name="primaryFile.name"
						:is-primary="true"
						:editing-version="editingVersion"
						:on-remove="undefined"
						@set-primary-file="(file) => file && replacePrimaryFile(file)"
					/>
				</div>
				<span>
					{{ formatMessage(messages.primaryFileDescription) }}
				</span>
				<Admonition v-if="showMissingModManifestWarning" type="warning">
					<IntlFormatted :message-id="modManifestWarningMessage">
						<template #schema-link="{ children }">
							<a
								href="https://dev.shroudforge.net/schemas/"
								target="_blank"
								rel="noopener noreferrer"
								class="font-semibold text-orange hover:underline"
							>
								<component :is="() => normalizeChildren(children)" />
							</a>
						</template>
					</IntlFormatted>
				</Admonition>
			</div>

			<div v-if="projectType !== 'modpack'" class="flex flex-col gap-2">
				<div class="flex flex-col gap-2">
					<Admonition v-if="hasSupplementaryFiles" type="warning">
						{{ formatMessage(messages.addFilesAdmonition) }}
					</Admonition>

					<span class="text-base font-semibold text-contrast">{{
						formatMessage(messages.supplementaryFilesLabel)
					}}</span>

					<DropzoneFileInput
						:aria-label="formatMessage(messages.uploadAdditionalFileAriaLabel)"
						multiple
						:accept="acceptFileFromProjectType(projectType)"
						:max-size="MAX_VERSION_FILE_SIZE_BYTES"
						size="small"
						:primary-prompt="null"
						:secondary-prompt="formatMessage(messages.uploadSecondaryPrompt)"
						@change="handleNewFiles"
					/>

					<div v-if="hasSupplementaryFiles" class="flex flex-col gap-2.5">
						<VersionFileRow
							v-for="versionFile in supplementaryExistingFiles"
							:key="versionFile.filename"
							:name="versionFile.filename"
							:is-primary="false"
							:initial-file-type="versionFile.file_type"
							:editing-version="editingVersion"
							:on-remove="() => handleRemoveExistingFile(versionFile.hashes.sha1 || '')"
							@set-file-type="(type) => (versionFile.file_type = type)"
						/>
						<VersionFileRow
							v-for="(versionFile, idx) in supplementaryNewFiles"
							:key="versionFile.file.name"
							:name="versionFile.file.name"
							:is-primary="false"
							:initial-file-type="versionFile.fileType"
							:editing-version="editingVersion"
							:on-remove="() => handleRemoveFile(idx + (primaryFile?.existing ? 0 : 1))"
							@set-file-type="(type) => (versionFile.fileType = type)"
							@set-primary-file="() => swapPrimaryFile(idx + (primaryFile?.existing ? 0 : 1))"
						/>
					</div>
				</div>
				<span>
					{{ formatMessage(messages.supplementaryFilesDescription) }}
				</span>
			</div>
		</template>
	</div>
</template>

<script lang="ts" setup>
import {
	Admonition,
	defineMessages,
	DropzoneFileInput,
	IntlFormatted,
	injectProjectPageContext,
	normalizeChildren,
	Tabs,
	type TabsTab,
	useVIntl,
} from '@shroudedit/ui'
import { acceptFileFromProjectType } from '@shroudedit/utils'

import { injectManageVersionContext } from '~/providers/version/manage-version-modal'

import VersionFileRow from '../components/VersionFileRow.vue'

const { projectV2 } = injectProjectPageContext()
const { formatMessage } = useVIntl()
const MAX_VERSION_FILE_SIZE_BYTES = 95 * 1024 * 1024

const {
	draftVersion,
	filesToAdd,
	existingFilesToDelete,
	handlingNewFiles,
	swapPrimaryFile,
	replacePrimaryFile,
	editingVersion,
	modal,
	primaryFile,
	handleNewFiles,
	projectType,
	inferredVersionData,
} = injectManageVersionContext()

const showMissingModManifestWarning = computed(
	() =>
		projectV2.actualProjectType === 'mod' &&
		primaryFile.value?.name.toLowerCase().endsWith('.zip') &&
		inferredVersionData.value?.hasModManifest === false,
)
const modManifestWarningMessage = computed(() =>
	inferredVersionData.value?.hasExtendedModManifest
		? messages.missingModManifestWithExtension
		: messages.missingBothModManifests,
)

const editTabs = computed<TabsTab[]>(() => [
	{ label: formatMessage(messages.metadataTab), value: 'metadata' },
	{ label: formatMessage(messages.detailsTab), value: 'add-details' },
	{ label: formatMessage(messages.filesTab), value: 'add-files' },
])

function setEditTab(tab: TabsTab) {
	modal.value?.setStage(tab.value)
}

function handleRemoveFile(index: number) {
	filesToAdd.value.splice(index, 1)
}

function handleRemoveExistingFile(sha1: string) {
	existingFilesToDelete.value.push(sha1)
	draftVersion.value.existing_files = draftVersion.value.existing_files?.filter(
		(file) => file.hashes.sha1 !== sha1,
	)
}

const supplementaryNewFiles = computed(() => {
	if (primaryFile.value?.existing) {
		return filesToAdd.value
	} else {
		return filesToAdd.value.slice(1)
	}
})

const supplementaryExistingFiles = computed(() => {
	if (primaryFile.value?.existing) {
		return draftVersion.value.existing_files?.slice(1)
	} else {
		return draftVersion.value.existing_files
	}
})

const hasSupplementaryFiles = computed(
	() => filesToAdd.value.length + (draftVersion.value.existing_files?.length || 0) > 1,
)

const messages = defineMessages({
	addFilesAdmonition: {
		id: 'create-project-version.create-modal.stage.add-files.admonition',
		defaultMessage:
			'Supplementary files are for supporting resources like source code, not for alternative versions or variants.',
	},
	uploadFileAriaLabel: {
		id: 'create-project-version.create-modal.stage.add-files.upload-file-aria-label',
		defaultMessage: 'Upload file',
	},
	uploadAdditionalFileAriaLabel: {
		id: 'create-project-version.create-modal.stage.add-files.upload-additional-file-aria-label',
		defaultMessage: 'Upload additional file',
	},
	uploadPrimaryPrompt: {
		id: 'create-project-version.create-modal.stage.add-files.upload-primary-prompt',
		defaultMessage: 'Upload primary and supporting files',
	},
	uploadModpackPrompt: {
		id: 'create-project-version.create-modal.stage.add-files.upload-modpack-prompt',
		defaultMessage: 'Upload one .sfpack archive',
	},
	uploadSecondaryPrompt: {
		id: 'create-project-version.create-modal.stage.add-files.upload-secondary-prompt',
		defaultMessage: 'Drag and drop files or click to browse',
	},
	primaryFileLabel: {
		id: 'create-project-version.create-modal.stage.add-files.primary-file-label',
		defaultMessage: 'Primary file',
	},
	primaryFileDescription: {
		id: 'create-project-version.create-modal.stage.add-files.primary-file-description',
		defaultMessage:
			'The primary file is the default file a user downloads when installing the project.',
	},
	missingModManifestWithExtension: {
		id: 'create-project-version.create-modal.stage.add-files.missing-mod-manifest-with-extension',
		defaultMessage:
			'This ZIP contains extended.mod.json but no mod.json. Some package details cannot be detected, but you can still upload it. See the <schema-link>ShroudForge schemas</schema-link>.',
	},
	missingBothModManifests: {
		id: 'create-project-version.create-modal.stage.add-files.missing-both-mod-manifests',
		defaultMessage:
			'This ZIP contains neither mod.json nor extended.mod.json. Some package details cannot be detected, but you can still upload it. See the <schema-link>ShroudForge schemas</schema-link>.',
	},
	supplementaryFilesLabel: {
		id: 'create-project-version.create-modal.stage.add-files.supplementary-files-label',
		defaultMessage: 'Supplementary files',
	},
	supplementaryFilesDescription: {
		id: 'create-project-version.create-modal.stage.add-files.supplementary-files-description',
		defaultMessage:
			'You can optionally add supplementary files such as source code, documentation, or required resource packs.',
	},
	metadataTab: {
		id: 'create-project-version.create-modal.stage.add-files.metadata-tab',
		defaultMessage: 'Metadata',
	},
	detailsTab: {
		id: 'create-project-version.create-modal.stage.add-files.details-tab',
		defaultMessage: 'Details',
	},
	filesTab: {
		id: 'create-project-version.create-modal.stage.add-files.files-tab',
		defaultMessage: 'Files',
	},
})
</script>
