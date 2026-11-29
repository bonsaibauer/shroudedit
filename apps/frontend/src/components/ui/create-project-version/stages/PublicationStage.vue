<template>
	<div class="flex w-full flex-col gap-5">
		<div>
			<h2 class="mb-1 text-lg font-semibold text-contrast">
				{{ formatMessage(messages.reviewTitle) }}
			</h2>
			<p class="m-0 text-sm text-secondary">
				{{ formatMessage(messages.reviewDescription) }}
			</p>
		</div>

		<section class="rounded-xl border border-solid border-surface-5 bg-surface-2 p-4">
			<div class="flex items-start gap-3">
				<InfoIcon
					v-if="packageIdStatus !== 'matches'"
					class="mt-0.5 size-5 shrink-0 text-blue"
				/>
				<CheckCircleIcon v-else class="mt-0.5 size-5 shrink-0 text-green" />
				<div class="min-w-0 flex-1">
					<h3 class="m-0 font-semibold text-contrast">
						{{ formatMessage(messages.projectIdentity) }}
					</h3>
					<p class="mb-0 mt-1 text-sm text-secondary">
						{{
							packageIdStatus === 'mismatch'
								? formatMessage(messages.identityNeedsUpdate, {
										packageId: inferredVersionData?.mod_id ?? '—',
										projectSlug: projectV2.slug,
									})
								: formatMessage(
										packageIdStatus === 'matches'
											? messages.identityMatches
											: messages.identityUnavailable,
									)
						}}
					</p>
				</div>
			</div>

			<div v-if="packageIdMismatch" class="mt-4 rounded-lg bg-surface-3 p-3">
				<div class="grid gap-3 sm:grid-cols-2">
					<div>
						<div class="mb-1 text-xs font-semibold text-secondary">
							{{ formatMessage(messages.primaryFile) }}
						</div>
						<div class="break-all font-mono text-sm text-contrast">
							{{ primaryFile?.name }}
						</div>
					</div>
					<div>
						<div class="mb-1 text-xs font-semibold text-secondary">
							{{ formatMessage(messages.projectSlug) }}
						</div>
						<div class="break-all font-mono text-sm text-contrast">{{ projectV2.slug }}</div>
					</div>
					<div>
						<div class="mb-1 text-xs font-semibold text-secondary">
							{{
								formatMessage(
									projectType === 'modpack' ? messages.modpackPackageId : messages.modPackageId,
								)
							}}
						</div>
						<div class="break-all font-mono text-sm text-contrast">
							{{ inferredVersionData?.mod_id ?? '—' }}
						</div>
					</div>
				</div>
				<p class="mb-0 mt-3 text-sm text-secondary">
					{{
						formatMessage(
							projectType === 'modpack' ? messages.modpackIdInstruction : messages.modIdInstruction,
							{ projectSlug: projectV2.slug },
						)
					}}
				</p>
			</div>
		</section>

		<section v-if="packageDifferences.length" class="flex flex-col gap-3">
			<div>
				<h3 class="mb-1 font-semibold text-contrast">
					{{ formatMessage(messages.metadataDifferences) }}
				</h3>
				<p class="m-0 text-sm text-secondary">
					{{ formatMessage(messages.metadataDifferencesDescription) }}
				</p>
			</div>

			<div
				v-for="difference in packageDifferences"
				:key="difference.key"
				class="rounded-xl border border-solid border-surface-5 bg-surface-2 p-4"
			>
				<h4 class="mb-3 mt-0 font-semibold text-contrast">
					{{ formatMessage(difference.label) }}
				</h4>
				<div class="grid gap-3 sm:grid-cols-2">
					<div class="min-w-0 rounded-lg bg-surface-3 p-3">
						<div class="mb-1 text-xs font-semibold text-secondary">
							{{ formatMessage(messages.packageValue) }}
						</div>
						<div
							class="max-h-36 overflow-auto whitespace-pre-wrap break-words text-sm text-primary"
						>
							{{ displayValue(difference.packageValue) }}
						</div>
					</div>
					<div class="min-w-0 rounded-lg bg-surface-3 p-3">
						<div class="mb-1 text-xs font-semibold text-secondary">
							{{ formatMessage(messages.catalogValue) }}
						</div>
						<div
							class="max-h-36 overflow-auto whitespace-pre-wrap break-words text-sm text-primary"
						>
							{{ displayValue(difference.publicationValue) }}
						</div>
					</div>
				</div>
				<p v-if="difference.key === 'version_number'" class="mb-0 mt-3 text-sm text-secondary">
					{{
						formatMessage(
							projectType === 'modpack'
								? messages.modpackVersionInstruction
								: messages.modVersionInstruction,
							{ publicationVersion: displayValue(difference.publicationValue) },
						)
					}}
				</p>

				<div class="mt-3 flex flex-col gap-2 sm:flex-row sm:justify-end">
					<Button
						:type="publicationDecisions[difference.key] === 'package' ? 'colored' : 'outlined'"
						:color="publicationDecisions[difference.key] === 'package' ? 'brand' : undefined"
						:aria-pressed="publicationDecisions[difference.key] === 'package'"
						class="sm:min-w-48"
						@click="usePackageValue(difference.key)"
					>
						<CheckIcon
							v-if="publicationDecisions[difference.key] === 'package'"
							aria-hidden="true"
						/>
						{{ formatMessage(messages.usePackageValue) }}
					</Button>
					<Button
						:type="publicationDecisions[difference.key] === 'publication' ? 'colored' : 'outlined'"
						:color="publicationDecisions[difference.key] === 'publication' ? 'brand' : undefined"
						:aria-pressed="publicationDecisions[difference.key] === 'publication'"
						class="sm:min-w-48"
						@click="keepPublicationValue(difference.key)"
					>
						<CheckIcon
							v-if="publicationDecisions[difference.key] === 'publication'"
							aria-hidden="true"
						/>
						{{ formatMessage(messages.keepPublicationValue) }}
					</Button>
				</div>
			</div>
		</section>

		<div
			v-else
			class="flex items-start gap-3 rounded-xl border border-solid border-surface-5 bg-surface-2 p-4"
		>
			<CheckCircleIcon class="mt-0.5 size-5 shrink-0 text-green" />
			<p class="m-0 text-sm text-secondary">
				{{ formatMessage(messages.noMetadataDifferences) }}
			</p>
		</div>

		<section
			v-if="inferredVersionData?.modpack_contents?.length"
			class="rounded-xl border border-solid border-surface-5 bg-surface-2 p-4"
		>
			<h3 class="m-0 font-semibold text-contrast">
				{{ formatMessage(messages.modpackContents) }}
			</h3>
			<ul class="mb-0 mt-2 max-h-48 list-none overflow-auto p-0 text-sm text-secondary">
				<li
					v-for="item in inferredVersionData.modpack_contents"
					:key="'path' in item ? item.path : item.id"
				>
					{{ 'path' in item ? item.path : item.id }} ·
					{{
						'path' in item
							? formatMessage(messages.bundledMod)
							: 'url' in item
								? formatMessage(messages.externalMod)
								: formatMessage(messages.catalogMod)
					}}
					<span v-if="item.optional"> · {{ formatMessage(messages.optionalMod) }}</span>
				</li>
			</ul>
		</section>
	</div>
</template>

<script setup lang="ts">
import { CheckCircleIcon, CheckIcon, InfoIcon } from '@shroudedit/assets'
import { Button, defineMessages, injectProjectPageContext, useVIntl } from '@shroudedit/ui'

import { injectManageVersionContext } from '~/providers/version/manage-version-modal'

const {
	inferredVersionData,
	packageIdMismatch,
	packageIdStatus,
	packageDifferences,
	publicationDecisions,
	primaryFile,
	projectType,
	usePackageValue,
	keepPublicationValue,
} = injectManageVersionContext()
const { projectV2 } = injectProjectPageContext()
const { formatMessage } = useVIntl()

const messages = defineMessages({
	reviewTitle: {
		id: 'create-project-version.publication.review-title',
		defaultMessage: 'Review package and publication values',
	},
	reviewDescription: {
		id: 'create-project-version.publication.review-description',
		defaultMessage:
			'Check the values read from the uploaded package. Choose which values to use before creating the version.',
	},
	projectIdentity: {
		id: 'create-project-version.publication.project-identity',
		defaultMessage: 'Project identity',
	},
	identityNeedsUpdate: {
		id: 'create-project-version.publication.identity-needs-update',
		defaultMessage:
			'The package ID must match this project’s slug. This ZIP contains “{packageId}”, while the project slug is “{projectSlug}”. The upload is blocked until these values match.',
	},
	identityMatches: {
		id: 'create-project-version.publication.identity-matches',
		defaultMessage: 'The package ID matches this project’s slug.',
	},
	identityUnavailable: {
		id: 'create-project-version.publication.identity-unavailable',
		defaultMessage:
			'The package ID could not be compared with the project slug. You can still continue.',
	},
	modVersionInstruction: {
		id: 'create-project-version.publication.mod-version-instruction',
		defaultMessage:
			'To keep publication version “{publicationVersion}”, set mod.json.version to the same value, create a new ZIP, then select it in the Files step.',
	},
	modpackVersionInstruction: {
		id: 'create-project-version.publication.modpack-version-instruction',
		defaultMessage:
			'To keep publication version “{publicationVersion}”, set modpack.json.version to the same value, create a new archive, then select it in the Files step.',
	},
	projectSlug: {
		id: 'create-project-version.publication.project-slug',
		defaultMessage: 'Project slug',
	},
	primaryFile: {
		id: 'create-project-version.publication.primary-file',
		defaultMessage: 'Primary package file',
	},
	modPackageId: {
		id: 'create-project-version.publication.mod-package-id',
		defaultMessage: 'Package ID · mod.json.id',
	},
	modpackPackageId: {
		id: 'create-project-version.publication.modpack-package-id',
		defaultMessage: 'Package ID · modpack.json.id',
	},
	modIdInstruction: {
		id: 'create-project-version.publication.mod-id-instruction',
		defaultMessage:
			'Set mod.json.id to “{projectSlug}” in mod.json, create a new ZIP, then select it in the Files step. The archive is not modified automatically.',
	},
	modpackIdInstruction: {
		id: 'create-project-version.publication.modpack-id-instruction',
		defaultMessage:
			'Set modpack.json.id to “{projectSlug}” in modpack.json, create a new archive, then select it in the Files step. The archive is not modified automatically.',
	},
	metadataDifferences: {
		id: 'create-project-version.publication.metadata-differences',
		defaultMessage: 'Metadata differences',
	},
	metadataDifferencesDescription: {
		id: 'create-project-version.publication.metadata-differences-description',
		defaultMessage:
			'Compare the package value with the value that will be published. Choose a value or update the package file for each difference.',
	},
	packageValue: {
		id: 'create-project-version.package-value',
		defaultMessage: 'Package',
	},
	catalogValue: {
		id: 'create-project-version.catalog-value',
		defaultMessage: 'Publication',
	},
	usePackageValue: {
		id: 'create-project-version.use-package-value',
		defaultMessage: 'Use package value',
	},
	keepPublicationValue: {
		id: 'create-project-version.publication.keep-value',
		defaultMessage: 'Keep publication value',
	},
	noMetadataDifferences: {
		id: 'create-project-version.publication.no-metadata-differences',
		defaultMessage: 'No conflicting metadata values were found in this package.',
	},
	modpackContents: {
		id: 'create-project-version.modpack-contents',
		defaultMessage: 'Modpack contents',
	},
	bundledMod: {
		id: 'create-project-version.bundled-mod',
		defaultMessage: 'Included mod',
	},
	externalMod: {
		id: 'create-project-version.external-mod',
		defaultMessage: 'External download',
	},
	catalogMod: {
		id: 'create-project-version.catalog-mod',
		defaultMessage: 'ShroudEdit mod',
	},
	optionalMod: {
		id: 'create-project-version.optional-mod',
		defaultMessage: 'Optional',
	},
})

function displayValue(value: unknown): string {
	if (Array.isArray(value)) return value.length ? value.join(', ') : '—'
	if (value === undefined || value === null || value === '') return '—'
	if (typeof value === 'object') return JSON.stringify(value) ?? String(value)
	return String(value)
}
</script>
