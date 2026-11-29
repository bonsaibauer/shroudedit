import {
	LeftArrowIcon,
	PlusIcon,
	RightArrowIcon,
	SaveIcon,
	SpinnerIcon,
	XIcon,
} from '@shroudedit/assets'
import type { StageConfigInput } from '@shroudedit/ui'
import { markRaw } from 'vue'

import DetailsStage from '~/components/ui/create-project-version/stages/DetailsStage.vue'

import type { ManageVersionContextValue } from '../manage-version-modal'

function hasValidSchematicMetadata(ctx: ManageVersionContextValue) {
	if (ctx.projectType.value !== 'schematic') return true

	const version = ctx.draftVersion.value
	const formatVersion = Number(version.schematic_format_version)
	return Boolean(
		Number.isInteger(formatVersion) &&
		formatVersion >= 1 &&
		formatVersion <= 2147483647 &&
		version.world_editor_version?.trim() &&
		version.schematic_width &&
		version.schematic_height &&
		version.schematic_depth,
	)
}

export const stageConfig: StageConfigInput<ManageVersionContextValue> = {
	id: 'add-details',
	stageContent: markRaw(DetailsStage),
	title: (ctx) => (ctx.editingVersion.value ? 'Edit version' : 'Details'),
	maxWidth: '744px',
	disableClose: (ctx) => ctx.isUploading.value,
	cannotNavigateForward: (ctx) => !hasValidSchematicMetadata(ctx),
	leftButtonConfig: (ctx) =>
		ctx.editingVersion.value
			? {
					label: 'Cancel',
					icon: XIcon,
					onClick: () => ctx.modal.value?.hide(),
				}
			: {
					label: 'Back',
					icon: LeftArrowIcon,
					disabled: ctx.isUploading.value,
					onClick: () => ctx.modal.value?.prevStage(),
				},
	rightButtonConfig: (ctx) => {
		if (ctx.editingVersion.value) {
			return {
				label: 'Save changes',
				icon: ctx.isSubmitting.value ? SpinnerIcon : SaveIcon,
				iconPosition: 'before',
				iconClass: ctx.isSubmitting.value ? 'animate-spin' : undefined,
				color: 'brand',
				disabled: ctx.isSubmitting.value || !hasValidSchematicMetadata(ctx),
				onClick: () => ctx.handleSaveVersionEdits(),
			}
		}

		if (ctx.inferredVersionData.value) {
			return {
				label: ctx.getNextLabel(),
				icon: RightArrowIcon,
				iconPosition: 'after',
				disabled: ctx.isSubmitting.value || !hasValidSchematicMetadata(ctx),
				onClick: () => ctx.modal.value?.nextStage(),
			}
		}

		return {
			label: ctx.isUploading.value
				? ctx.uploadProgress.value.progress >= 1
					? 'Creating version'
					: `Uploading ${Math.round(ctx.uploadProgress.value.progress * 100)}%`
				: 'Create version',
			icon: ctx.isSubmitting.value ? SpinnerIcon : PlusIcon,
			iconPosition: 'before',
			iconClass: ctx.isSubmitting.value ? 'animate-spin' : undefined,
			color: 'brand',
			disabled: ctx.isSubmitting.value || !hasValidSchematicMetadata(ctx),
			onClick: () => ctx.handleCreateVersion(),
		}
	},
	nonProgressStage: (ctx) => ctx.editingVersion.value,
}
