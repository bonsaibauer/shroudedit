import { LeftArrowIcon, PlusIcon, SpinnerIcon } from '@shroudedit/assets'
import type { StageConfigInput } from '@shroudedit/ui'
import { markRaw } from 'vue'

import PublicationStage from '~/components/ui/create-project-version/stages/PublicationStage.vue'

import type { ManageVersionContextValue } from '../manage-version-modal'

export const stageConfig: StageConfigInput<ManageVersionContextValue> = {
	id: 'publication',
	stageContent: markRaw(PublicationStage),
	title: 'Publication',
	skip: (ctx) => ctx.editingVersion.value || !ctx.inferredVersionData.value,
	maxWidth: '744px',
	disableClose: (ctx) => ctx.isUploading.value,
	leftButtonConfig: (ctx) => ({
		label: 'Back',
		icon: LeftArrowIcon,
		disabled: ctx.isSubmitting.value,
		onClick: () => ctx.modal.value?.prevStage(),
	}),
	rightButtonConfig: (ctx) => ({
		label: ctx.isUploading.value
			? ctx.uploadProgress.value.progress >= 1
				? 'Creating version'
				: `Uploading ${Math.round(ctx.uploadProgress.value.progress * 100)}%`
			: 'Create version',
		icon: ctx.isSubmitting.value ? SpinnerIcon : PlusIcon,
		iconPosition: 'before',
		iconClass: ctx.isSubmitting.value ? 'animate-spin' : undefined,
		color: 'brand',
		disabled: ctx.isSubmitting.value || !ctx.publicationReady.value,
		onClick: () => ctx.handleCreateVersion(),
	}),
}
