import type { Labrinth, UploadProgress } from '@shroudedit/api-client'
import { SaveIcon, SpinnerIcon } from '@shroudedit/assets'
import {
	type ComboboxOption,
	commonMessages,
	createContext,
	defineMessage,
	injectNotificationManager,
	injectProjectPageContext,
	injectShroudEditClient,
	type MessageDescriptor,
	type MultiStageModal,
	resolveCtxFn,
	type StageButtonConfig,
	type StageConfigInput,
	useVIntl,
} from '@shroudedit/ui'
import type { ComputedRef, Ref, ShallowRef } from 'vue'
import type { ComponentExposed } from 'vue-component-type-helpers'

import {
	type InferredVersionInfo,
	inferVersionInfo,
	InvalidModManifestError,
} from '~/helpers/infer'
import { InvalidSfpackError } from '~/helpers/infer/sfpack'

import { stageConfigs } from './stages'

const EMPTY_DRAFT_VERSION: Labrinth.Versions.v3.DraftVersion = {
	project_id: '',
	name: '',
	version_number: '',
	version_type: 'release',
	loaders: [],
	game_versions: [],
	featured: false,
	status: 'draft',
	changelog: '',
	dependencies: [],
}

function cloneReactiveValue<T>(value: T): T {
	if (!value || typeof value !== 'object') return value

	const rawValue = toRaw(value)
	if (Array.isArray(rawValue)) return rawValue.map(cloneReactiveValue) as T

	const prototype = Object.getPrototypeOf(rawValue)
	if (prototype !== Object.prototype && prototype !== null) return rawValue as T

	return Object.fromEntries(
		Object.entries(rawValue).map(([key, nestedValue]) => [key, cloneReactiveValue(nestedValue)]),
	) as T
}

function cloneDraftVersion(
	version: Labrinth.Versions.v3.DraftVersion | null = null,
): Labrinth.Versions.v3.DraftVersion {
	const clonedVersion = cloneReactiveValue(version ?? EMPTY_DRAFT_VERSION)
	return { ...clonedVersion, loaders: clonedVersion.loaders ?? [] }
}

export type VersionStage =
	| 'add-files'
	| 'add-details'
	| 'publication'
	| 'add-loaders'
	| 'add-mc-versions'
	| 'add-environment'
	| 'add-changelog'
	| 'from-details-loaders'
	| 'from-details-mc-versions'
	| 'from-details-environment'
	| 'from-details-dependencies'

export type SuggestedDependency = Labrinth.Versions.v3.Dependency & {
	name?: string
	icon?: string
	versionNumber?: string
}

export interface PrimaryFile {
	name: string
	fileType?: string
	existing?: boolean
}

export type ComparableField =
	| 'name'
	| 'version_number'
	| 'version_type'
	| 'game_versions'
	| 'environment'
	| 'changelog'
	| 'loaders'

export interface PackageDifference {
	key: ComparableField
	label: MessageDescriptor
	packageValue: unknown
	publicationValue: unknown
}

export interface ManageVersionContextValue {
	// State
	draftVersion: Ref<Labrinth.Versions.v3.DraftVersion>
	filesToAdd: Ref<Labrinth.Versions.v3.DraftVersionFile[]>
	existingFilesToDelete: Ref<Labrinth.Versions.v3.VersionFileHash['sha1'][]>
	inferredVersionData: Ref<InferredVersionInfo | undefined>
	projectType: Ref<Labrinth.Projects.v2.ProjectType | undefined>
	dependencyProjects: Ref<Record<string, Labrinth.Projects.v3.Project>>
	dependencyVersions: Ref<Record<string, Labrinth.Versions.v3.Version>>
	projectsFetchLoading: Ref<boolean>
	handlingNewFiles: Ref<boolean>
	suggestedDependencies: Ref<SuggestedDependency[] | null>
	newDependencyProjectId: Ref<string | undefined>
	newDependencyType: Ref<Labrinth.Versions.v2.DependencyType>
	newDependencyVersionId: Ref<string | null>
	newDependencyVersions: Ref<ComboboxOption<string>[]>
	visibleSuggestedDependencies: ComputedRef<SuggestedDependency[]>
	primaryFile: ComputedRef<PrimaryFile | null>
	packageIdMismatch: ComputedRef<boolean>
	packageVersionMismatch: ComputedRef<boolean>
	packageDifferences: ComputedRef<PackageDifference[]>
	unresolvedPackageDifferences: ComputedRef<PackageDifference[]>
	publicationReady: ComputedRef<boolean>
	publicationDecisions: Ref<Partial<Record<ComparableField, 'package' | 'publication'>>>

	// Stage management
	stageConfigs: StageConfigInput<ManageVersionContextValue>[]
	isSubmitting: Ref<boolean>
	isUploading: Ref<boolean>
	uploadProgress: Ref<UploadProgress>
	modal: ShallowRef<ComponentExposed<typeof MultiStageModal> | null>

	// Computed state
	editingVersion: ComputedRef<boolean>
	packageIdStatus: ComputedRef<'unavailable' | 'matches' | 'mismatch'>
	noEnvironmentProject: ComputedRef<boolean>
	noDependenciesProject: ComputedRef<boolean>

	// Stage helpers
	getNextLabel: (currentIndex?: number | null) => string
	saveButtonConfig: () => StageButtonConfig
	usePackageValue: (key: ComparableField) => void
	keepPublicationValue: (key: ComparableField) => void

	// Version methods
	newDraftVersion: (projectId: string, version?: Labrinth.Versions.v3.DraftVersion | null) => void
	handleNewFiles: (newFiles: File[]) => Promise<void>
	swapPrimaryFile: (index: number) => void
	replacePrimaryFile: (file: File) => Promise<void>
	getProject: (projectId: string) => Promise<Labrinth.Projects.v3.Project>
	getVersion: (versionId: string) => Promise<Labrinth.Versions.v3.Version>
	resetNewDependency: () => void
	addNewDependency: () => boolean

	// Submission methods
	handleCreateVersion: () => Promise<void>
	handleSaveVersionEdits: () => Promise<void>
}

const PROJECT_TYPE_LOADERS: Record<string, readonly string[]> = {
	mod: ['shroudtopia', 'shroudforge', 'eml'],
} as const

export const fileTypeLabels: Record<Labrinth.Versions.v3.FileType | 'primary', string> = {
	primary: 'Primary',
	unknown: 'Other',
	'sources-jar': 'Sources JAR',
	'dev-jar': 'Dev JAR',
	'javadoc-jar': 'Javadoc JAR',
	signature: 'Signature',
}

export const fileTypeMessages: Record<
	Labrinth.Versions.v3.FileType | 'primary',
	MessageDescriptor
> = {
	primary: defineMessage({
		id: 'version.file-type.primary',
		defaultMessage: 'Primary',
	}),
	unknown: defineMessage({
		id: 'version.file-type.unknown',
		defaultMessage: 'Other',
	}),
	'sources-jar': defineMessage({
		id: 'version.file-type.sources-jar',
		defaultMessage: 'Sources jar',
	}),
	'dev-jar': defineMessage({
		id: 'version.file-type.dev-jar',
		defaultMessage: 'Dev jar',
	}),
	'javadoc-jar': defineMessage({
		id: 'version.file-type.javadoc-jar',
		defaultMessage: 'Javadoc jar',
	}),
	signature: defineMessage({
		id: 'version.file-type.signature',
		defaultMessage: 'Signature file',
	}),
}

const comparableFields: { key: ComparableField; label: MessageDescriptor }[] = [
	{
		key: 'name',
		label: defineMessage({
			id: 'create-project-version.publication.field.subtitle',
			defaultMessage: 'Version subtitle',
		}),
	},
	{
		key: 'version_number',
		label: defineMessage({
			id: 'create-project-version.publication.field.version-number',
			defaultMessage: 'Version number',
		}),
	},
	{
		key: 'version_type',
		label: defineMessage({
			id: 'create-project-version.publication.field.release-channel',
			defaultMessage: 'Release channel',
		}),
	},
	{
		key: 'game_versions',
		label: defineMessage({
			id: 'create-project-version.publication.field.game-versions',
			defaultMessage: 'Game versions',
		}),
	},
	{
		key: 'environment',
		label: defineMessage({
			id: 'create-project-version.publication.field.environment',
			defaultMessage: 'Environment',
		}),
	},
	{
		key: 'changelog',
		label: defineMessage({
			id: 'create-project-version.publication.field.changelog',
			defaultMessage: 'Changelog',
		}),
	},
	{
		key: 'loaders',
		label: defineMessage({
			id: 'create-project-version.publication.field.loaders',
			defaultMessage: 'Loaders',
		}),
	},
]

const invalidModManifestMessage = defineMessage({
	id: 'create-project-version.invalid-mod-manifest',
	defaultMessage: '{filename} does not match ShroudForge schema 1.8.2.',
})

const missingModManifestMessage = defineMessage({
	id: 'create-project-version.missing-mod-manifest',
	defaultMessage: 'Upload a ZIP archive that contains a mod.json file.',
})

const sfbpMessages = {
	invalidTitle: defineMessage({
		id: 'create-project-version.sfbp.invalid-title',
		defaultMessage: 'Invalid blueprint file',
	}),
	invalidExtension: defineMessage({
		id: 'create-project-version.sfbp.invalid-extension',
		defaultMessage: 'ShroudForge World Editor exports must use the .sfbp file extension.',
	}),
	readFailure: defineMessage({
		id: 'create-project-version.sfbp.read-failure',
		defaultMessage: 'The SFBP file could not be read.',
	}),
}

export const [injectManageVersionContext, provideManageVersionContext] =
	createContext<ManageVersionContextValue>('CreateProjectVersionModal')

export function createManageVersionContext(
	modal: ShallowRef<ComponentExposed<typeof MultiStageModal> | null>,
	onSave?: () => void,
): ManageVersionContextValue {
	const { labrinth } = injectShroudEditClient()
	const { addNotification } = injectNotificationManager()
	const { invalidate, projectV2 } = injectProjectPageContext()
	const { formatMessage } = useVIntl()

	// State
	const draftVersion = ref<Labrinth.Versions.v3.DraftVersion>(structuredClone(EMPTY_DRAFT_VERSION))
	const filesToAdd = ref<Labrinth.Versions.v3.DraftVersionFile[]>([])
	const existingFilesToDelete = ref<Labrinth.Versions.v3.VersionFileHash['sha1'][]>([])
	const handlingNewFiles = ref(false)
	const inferredVersionData = ref<InferredVersionInfo>()
	const dependencyProjects = ref<Record<string, Labrinth.Projects.v3.Project>>({})
	const dependencyVersions = ref<Record<string, Labrinth.Versions.v3.Version>>({})
	const projectsFetchLoading = ref(false)
	const suggestedDependencies = ref<SuggestedDependency[] | null>(null)
	const publicationDecisions = ref<Partial<Record<ComparableField, 'package' | 'publication'>>>({})
	const newDependencyProjectId = ref<string>()
	const newDependencyType = ref<Labrinth.Versions.v2.DependencyType>('required')
	const newDependencyVersionId = ref<string | null>(null)
	const newDependencyVersions = ref<ComboboxOption<string>[]>([])

	const isSubmitting = ref(false)
	const isUploading = ref(false)
	const uploadProgress = ref<UploadProgress>({ loaded: 0, total: 0, progress: 0 })

	const projectType = computed<Labrinth.Projects.v2.ProjectType>(() => {
		if (projectV2.value.project_type === 'server') return 'server'
		if (projectV2.value.actualProjectType !== 'project') {
			return projectV2.value.actualProjectType
		}
		return projectV2.value.project_type
	})

	// Computed state
	const editingVersion = computed(() => Boolean(draftVersion.value.version_id))
	const packageIdStatus = computed<'unavailable' | 'matches' | 'mismatch'>(() => {
		const packageId = inferredVersionData.value?.mod_id
		const projectSlug = projectV2.value.slug?.toLowerCase()
		if (!packageId || !projectSlug) return 'unavailable'
		return packageId === projectSlug ? 'matches' : 'mismatch'
	})
	const packageIdMismatch = computed(() => packageIdStatus.value === 'mismatch')
	const packageVersionMismatch = computed(() =>
		Boolean(
			inferredVersionData.value?.version_number &&
			inferredVersionData.value.version_number !== draftVersion.value.version_number,
		),
	)
	const packageDifferences = computed<PackageDifference[]>(() =>
		comparableFields.flatMap(({ key, label }) => {
			if (
				!inferredVersionData.value?.package_fields?.includes(key) &&
				!(key === 'version_number' && packageVersionMismatch.value)
			)
				return []
			const packageValue = inferredVersionData.value[key]
			const publicationValue = draftVersion.value[key]
			if (JSON.stringify(packageValue) === JSON.stringify(publicationValue)) return []
			return [{ key, label, packageValue, publicationValue }]
		}),
	)
	const unresolvedPackageDifferences = computed(() =>
		packageDifferences.value.filter(
			(difference) => publicationDecisions.value[difference.key] === undefined,
		),
	)
	const publicationReady = computed(
		() =>
			!packageIdMismatch.value &&
			(!packageVersionMismatch.value || publicationDecisions.value.version_number === 'package') &&
			unresolvedPackageDifferences.value.length === 0,
	)

	const visibleSuggestedDependencies = computed<SuggestedDependency[]>(() => {
		const existingDeps = draftVersion.value.dependencies ?? []
		const seenKeys = new Set<string>()

		const isDuplicateSuggestion = (dep: SuggestedDependency) => {
			const key = `${dep.project_id ?? ''}:${dep.version_id ?? ''}`
			if (seenKeys.has(key)) return true
			seenKeys.add(key)
			return false
		}

		const isAlreadyAdded = (dep: SuggestedDependency) =>
			existingDeps.some((existing) => {
				if (existing.project_id !== dep.project_id) return false
				if (!existing.version_id && !dep.version_id) return true
				return existing.version_id === dep.version_id
			})

		return (suggestedDependencies.value ?? [])
			.filter((dep) => !isDuplicateSuggestion(dep))
			.filter((dep) => !isAlreadyAdded(dep))
			.sort((a, b) => (a.name ?? '').localeCompare(b.name ?? ''))
	})

	// Version management methods
	function newDraftVersion(
		projectId: string,
		version: Labrinth.Versions.v3.DraftVersion | null = null,
	) {
		draftVersion.value = cloneDraftVersion(version)
		if (
			!version &&
			(projectV2.value.project_type === 'mod' || projectV2.value.actualProjectType === 'mod')
		) {
			draftVersion.value.loaders = ['shroudforge']
		} else if (
			!version &&
			(projectV2.value.project_type === 'modpack' ||
				projectV2.value.actualProjectType === 'modpack')
		) {
			draftVersion.value.loaders = ['shroudforge']
		}
		draftVersion.value.project_id = projectId
		filesToAdd.value = []
		existingFilesToDelete.value = []
		inferredVersionData.value = undefined
		publicationDecisions.value = {}
		resetNewDependency()
	}

	async function handleNewFiles(newFiles: File[]) {
		if (handlingNewFiles.value || newFiles.length === 0) return
		if (
			projectType.value === 'modpack' &&
			(newFiles.length !== 1 || filesToAdd.value.length || editingVersion.value)
		) {
			addNotification({
				title: 'Invalid modpack files',
				text: 'Publish a new modpack version with exactly one .sfpack archive.',
				type: 'error',
			})
			return
		}

		if (
			projectType.value === 'schematic' &&
			newFiles.some((file) => !file.name.toLowerCase().endsWith('.sfbp'))
		) {
			addNotification({
				title: formatMessage(sfbpMessages.invalidTitle),
				text: formatMessage(sfbpMessages.invalidExtension),
				type: 'error',
			})
			return
		}

		const primaryFileIndex = primaryFile.value ? null : detectPrimaryFileIndex(newFiles)
		if (hasSupplementarySfpackFile(newFiles, primaryFileIndex)) {
			notifyInvalidSupplementarySfpack()
			return
		}

		handlingNewFiles.value = true
		try {
			if (primaryFileIndex !== null) {
				const file = newFiles[primaryFileIndex]
				if (!(await addDetectedData(file))) return
				filesToAdd.value.push({ file })
			}

			newFiles.forEach((file, index) => {
				if (index !== primaryFileIndex) filesToAdd.value.push({ file })
			})

			if (
				primaryFileIndex !== null &&
				!editingVersion.value &&
				filesToAdd.value.length === 1 &&
				modal.value?.currentStageIndex === 0 &&
				!(
					projectV2.value.actualProjectType === 'mod' &&
					inferredVersionData.value?.hasModManifest === false
				)
			) {
				modal.value.nextStage()
			}
		} finally {
			handlingNewFiles.value = false
		}
	}

	async function replacePrimaryFile(file: File) {
		if (!editingVersion.value && (await addDetectedData(file))) {
			filesToAdd.value[0] = { file }
		}
	}

	async function swapPrimaryFile(index: number) {
		const files = filesToAdd.value
		if (index <= 0 || index >= files.length || editingVersion.value) return
		if (!(await addDetectedData(files[index].file))) return

		files[0].fileType = 'unknown'
		files[index].fileType = 'unknown'
		;[files[0], files[index]] = [files[index], files[0]]
	}

	async function inferEnvironmentFromVersions(
		projectId: string,
		loaders: string[],
	): Promise<Labrinth.Projects.v3.Environment | undefined> {
		try {
			const versions = await labrinth.versions_v3.getProjectVersions(projectId, {
				loaders,
			})

			if (versions.length > 0) {
				const mostRecentVersion = versions[0]
				const version = await labrinth.versions_v3.getVersion(mostRecentVersion.id)
				return version.environment !== 'unknown' ? version.environment : undefined
			}
		} catch (error) {
			console.error('Error fetching versions for environment inference:', error)
		}
		return undefined
	}

	async function setInferredVersionData(
		file: File,
		project: Labrinth.Projects.v2.Project,
	): Promise<InferredVersionInfo> {
		const inferred = await inferVersionInfo(file, projectType.value)
		inferred.loaders = inferred.loaders?.filter((loader) =>
			PROJECT_TYPE_LOADERS.mod.includes(loader),
		)
		if (inferred.loaders?.length) {
			inferred.environment ??= await inferEnvironmentFromVersions(project.id, inferred.loaders)
		}

		inferredVersionData.value = inferred

		return inferred
	}

	// Stage visibility computeds (inlined)
	const noEnvironmentProject = computed(() => {
		const hasModLoaders = draftVersion.value.loaders.some((loader) =>
			PROJECT_TYPE_LOADERS.mod.includes(loader),
		)
		return !hasModLoaders && projectType.value !== 'modpack'
	})
	const noDependenciesProject = computed(
		() =>
			projectType.value === 'modpack' ||
			Boolean(inferredVersionData.value?.mod_id) ||
			(draftVersion.value.loaders.some((loader) => loader === 'shroudforge' || loader === 'eml') &&
				Boolean(draftVersion.value.existing_files?.[0]?.filename.toLowerCase().endsWith('.zip'))),
	)

	const getProject = async (projectId: string) => {
		if (dependencyProjects.value[projectId]) {
			return dependencyProjects.value[projectId]
		}
		const proj = await labrinth.projects_v3.get(projectId)
		dependencyProjects.value[projectId] = proj
		return proj
	}

	const getVersion = async (versionId: string) => {
		if (dependencyVersions.value[versionId]) {
			return dependencyVersions.value[versionId]
		}
		const version = await labrinth.versions_v3.getVersion(versionId)
		dependencyVersions.value[versionId] = version
		return version
	}

	function resetNewDependency() {
		newDependencyProjectId.value = undefined
		newDependencyVersionId.value = null
		newDependencyType.value = 'required'
		newDependencyVersions.value = []
	}

	function addNewDependency() {
		if (!newDependencyProjectId.value) return false
		if (!draftVersion.value.dependencies) draftVersion.value.dependencies = []

		const dependency: Labrinth.Versions.v3.Dependency = {
			project_id: newDependencyProjectId.value,
			version_id: newDependencyVersionId.value || undefined,
			dependency_type: newDependencyType.value,
		}

		const alreadyAdded = draftVersion.value.dependencies.some((existing) => {
			if (existing.project_id !== dependency.project_id) return false
			if (!existing.version_id && !dependency.version_id) return true
			return existing.version_id === dependency.version_id
		})

		if (alreadyAdded) {
			addNotification({
				title: 'Dependency already added',
				text: 'You cannot add the same dependency twice.',
				type: 'error',
			})
			return false
		}

		projectsFetchLoading.value = true
		draftVersion.value.dependencies.push(dependency)
		resetNewDependency()
		return true
	}

	// Primary file computed
	const primaryFile = computed<PrimaryFile | null>(() => {
		const existingPrimaryFile = draftVersion.value.existing_files?.[0]
		if (existingPrimaryFile) {
			return {
				name: existingPrimaryFile.filename,
				fileType: existingPrimaryFile.file_type,
				existing: true,
			}
		}

		const addedPrimaryFile = filesToAdd.value[0]
		if (addedPrimaryFile) {
			return {
				name: addedPrimaryFile.file.name,
				fileType: addedPrimaryFile.fileType,
				existing: false,
			}
		}

		return null
	})

	// File handling helpers
	function isSfpackFile(file: File): boolean {
		const name = file.name.toLowerCase()
		return name.endsWith('.sfpack')
	}

	function hasSupplementarySfpackFile(
		files: File[] | Labrinth.Versions.v3.DraftVersionFile[],
		primaryFileIndex: number | null = 0,
	): boolean {
		return files.some((file, index) => {
			const rawFile = 'file' in file ? file.file : file
			return index !== primaryFileIndex && isSfpackFile(rawFile)
		})
	}

	function notifyInvalidSupplementarySfpack() {
		addNotification({
			title: 'Invalid supplementary file',
			text: '.sfpack archives must be uploaded as the primary file',
			type: 'error',
		})
	}

	function detectPrimaryFileIndex(files: File[]): number {
		const extensionPriority = ['.sfbp', '.sfpack', '.zip']

		for (const ext of extensionPriority) {
			const matches = files.filter((file) => file.name.toLowerCase().endsWith(ext))
			if (matches.length > 0) {
				const shortest = matches.reduce((a, b) => (a.name.length < b.name.length ? a : b))
				return files.indexOf(shortest)
			}
		}

		return 0
	}

	const addDetectedData = async (file?: File) => {
		if (editingVersion.value) return true

		const primaryFileData = file ?? filesToAdd.value[0]?.file
		if (!primaryFileData) return false

		try {
			const previousInferred = inferredVersionData.value
			const inferredData = await setInferredVersionData(primaryFileData, projectV2.value)
			publicationDecisions.value = {}
			const draftFields = draftVersion.value as unknown as Record<string, unknown>
			const previousFields = previousInferred as Record<string, unknown> | undefined
			const detectedFields = Object.fromEntries(
				Object.entries(inferredData).filter(([key, value]) => {
					if (
						key === 'mod_id' ||
						key === 'package_fields' ||
						key === 'modpack_contents' ||
						key === 'hasModManifest' ||
						key === 'hasExtendedModManifest' ||
						value === undefined
					)
						return false
					const current = draftFields[key]
					if (previousFields && previousFields[key] !== undefined) {
						return JSON.stringify(current) === JSON.stringify(previousFields[key])
					}
					return (
						current === undefined ||
						current === null ||
						current === '' ||
						(Array.isArray(current) && current.length === 0) ||
						(key === 'version_type' && current === 'release')
					)
				}),
			)

			const updatedDraftVersion = {
				...draftVersion.value,
				...detectedFields,
			}
			draftVersion.value = {
				...updatedDraftVersion,
				loaders: updatedDraftVersion.loaders ?? [],
			}
			return true
		} catch (err) {
			if (err instanceof InvalidSfpackError) {
				addNotification({
					title: 'Invalid ShroudForge modpack',
					text: err.message,
					type: 'error',
				})
				return false
			}
			if (err instanceof InvalidModManifestError) {
				addNotification({
					title: formatMessage(commonMessages.errorNotificationTitle),
					text: err.filename
						? formatMessage(invalidModManifestMessage, { filename: err.filename })
						: formatMessage(missingModManifestMessage),
					type: 'error',
				})
				return false
			}
			console.error('Error parsing version file data', err)
			if (projectType.value === 'schematic') {
				const message = err instanceof Error ? err.message : formatMessage(sfbpMessages.readFailure)
				addNotification({
					title: formatMessage(sfbpMessages.invalidTitle),
					text: message,
					type: 'error',
				})
				filesToAdd.value = []
				modal.value?.setStage('add-files')
				return false
			}
			return true
		}
	}

	function usePackageValue(key: ComparableField) {
		publicationDecisions.value[key] = 'package'
	}

	function keepPublicationValue(key: ComparableField) {
		publicationDecisions.value[key] = 'publication'
	}

	// Watch draft version dependencies to fetch project/version data
	watch(
		draftVersion,
		async (version) => {
			if (noDependenciesProject.value) return
			const deps = version.dependencies || []

			for (const dep of deps) {
				try {
					if (dep?.project_id) await getProject(dep.project_id)
					if (dep?.version_id) await getVersion(dep.version_id)
				} catch (error: any) {
					addNotification({
						title: 'Could not fetch dependency data',
						text: error.data ? error.data.description : error,
						type: 'error',
					})
				}
			}
			projectsFetchLoading.value = false
		},
		{ immediate: true, deep: true },
	)

	watch(newDependencyProjectId, async () => {
		newDependencyVersionId.value = null
		newDependencyType.value = 'required'

		if (!newDependencyProjectId.value) {
			newDependencyVersions.value = []
			return
		}

		try {
			const versions = await labrinth.versions_v3.getProjectVersions(newDependencyProjectId.value)
			newDependencyVersions.value = versions.map((version) => ({
				label: version.version_number,
				value: version.id,
			}))
		} catch (error: any) {
			addNotification({
				title: 'An error occurred',
				text: error.data ? error.data.description : error,
				type: 'error',
			})
		}
	})

	// Watch loaders to infer environment if not set
	watch(
		() => draftVersion.value.loaders,
		async (loaders) => {
			if (noEnvironmentProject.value) return
			if (draftVersion.value.environment) return
			if (!loaders?.length) return

			const projectId = draftVersion.value.project_id
			if (!projectId) return

			const environment = await inferEnvironmentFromVersions(projectId, loaders)
			if (environment && !draftVersion.value.environment) {
				draftVersion.value.environment = environment
				inferredVersionData.value = { ...inferredVersionData.value, environment }
			}
		},
	)

	// Watch loaders to fetch suggested dependencies
	// Gets the most recent version that matches loaders and suggests its dependencies
	watch(
		() => draftVersion.value.loaders,
		async (loaders) => {
			if (noDependenciesProject.value) return
			try {
				const projectId = draftVersion.value.project_id
				if (!projectId) return

				try {
					let versions = await labrinth.versions_v3.getProjectVersions(projectId, {
						loaders,
					})
					if (!versions || versions.length === 0) {
						versions = await labrinth.versions_v3.getProjectVersions(projectId)
					}

					// Get the most recent matching version and extract its dependencies
					if (versions.length > 0) {
						suggestedDependencies.value = []
						const mostRecentVersion = versions[0]
						for (const dep of mostRecentVersion.dependencies) {
							suggestedDependencies.value.push({
								project_id: dep.project_id,
								version_id: dep.version_id,
								dependency_type: dep.dependency_type,
								file_name: dep.file_name,
							})
						}
					} else {
						suggestedDependencies.value = null
					}
				} catch (error: any) {
					console.error(`Failed to get versions for project ${projectId}:`, error)
				}

				for (const dep of suggestedDependencies.value ?? []) {
					try {
						if (dep.project_id) {
							const proj = await getProject(dep.project_id)
							dep.name = proj.name
							dep.icon = proj.icon_url
						}

						if (dep.version_id) {
							const version = await getVersion(dep.version_id)
							dep.versionNumber = version.version_number
						}
					} catch (error: any) {
						console.error(`Failed to fetch project/version data for dependency:`, error)
					}
				}
			} catch (error: any) {
				addNotification({
					title: 'Could not fetch suggested dependencies',
					text: error.data ? error.data.description : error,
					type: 'error',
				})
			}
		},
		{ immediate: true },
	)

	// Submission handlers
	async function handleCreateVersion() {
		const version = cloneDraftVersion(draftVersion.value)
		const files = toRaw(filesToAdd.value)
		if (!publicationReady.value) {
			modal.value?.setStage('publication')
			return
		}
		const versionFields = version as unknown as Record<string, unknown>
		for (const [key, decision] of Object.entries(publicationDecisions.value)) {
			if (decision !== 'package') continue
			const packageValue = inferredVersionData.value?.[key as ComparableField]
			if (packageValue !== undefined) versionFields[key] = cloneReactiveValue(packageValue)
		}
		if (projectType.value === 'modpack' && (files.length !== 1 || !isSfpackFile(files[0].file))) {
			notifyInvalidSupplementarySfpack()
			return
		}

		if (hasSupplementarySfpackFile(files)) {
			notifyInvalidSupplementarySfpack()
			return
		}

		isSubmitting.value = true
		isUploading.value = true

		// Reset progress and navigate to uploading stage
		uploadProgress.value = { loaded: 0, total: 0, progress: 0 }

		if (noEnvironmentProject.value) version.environment = undefined

		try {
			const uploadHandle = labrinth.versions_v3.createVersion(
				version,
				files,
				projectType.value ?? null,
			)

			// Subscribe to progress updates
			uploadHandle.onProgress((progress) => {
				uploadProgress.value = progress
			})

			// Wait for upload to complete
			await uploadHandle.promise

			isUploading.value = false
			await nextTick()
			modal.value?.hide()

			addNotification({
				title: 'Project version created',
				text: 'The version has been successfully added to your project.',
				type: 'success',
			})
			await invalidate()
			onSave?.()
		} catch (err: any) {
			const errorDescription = err?.data?.description
			const errorMessage = [
				typeof errorDescription === 'string' ? errorDescription : '',
				err instanceof Error ? err.message : String(err),
			].join(' ')
			const isPublicationMismatch =
				[
					'must match project slug',
					'must match the project slug',
					'must match published version',
					'must match the published version',
				].some((message) => errorMessage.includes(message))
			if (isPublicationMismatch) {
				modal.value?.setStage('publication')
			}
			if (
				!isPublicationMismatch ||
				(!packageIdMismatch.value && !packageVersionMismatch.value)
			) {
				addNotification({
					title: 'Could not create project version',
					text: errorDescription || errorMessage.trim(),
					type: 'error',
				})
			}
		}
		isUploading.value = false
		isSubmitting.value = false
	}

	async function handleSaveVersionEdits() {
		const version = toRaw(draftVersion.value)
		const files = toRaw(filesToAdd.value)
		const filesToDelete = toRaw(existingFilesToDelete.value)

		isSubmitting.value = true

		// Reset progress if we have files to upload
		if (files.length > 0) {
			isUploading.value = true
			uploadProgress.value = { loaded: 0, total: 0, progress: 0 }
		}

		if (noEnvironmentProject.value) version.environment = undefined

		try {
			if (!version.version_id) throw new Error('Version ID is required to save edits.')

			const data: Labrinth.Versions.v3.ModifyVersionRequest = {
				name: version.name || version.version_number,
				version_number: version.version_number,
				changelog: version.changelog,
				version_type: version.version_type,
				dependencies: version.dependencies || [],
				game_versions: version.game_versions,
				loaders: version.loaders,
				environment: version.environment,
				schematic_format_version: version.schematic_format_version,
				world_editor_version: version.world_editor_version,
				schematic_width: version.schematic_width,
				schematic_height: version.schematic_height,
				schematic_depth: version.schematic_depth,
				schematic_installation: version.schematic_installation,
				file_types: version.existing_files
					?.filter((file) => file.file_type)
					.map((file) => ({
						algorithm: 'sha1',
						hash: file.hashes.sha1,
						file_type: file.file_type ?? null,
					})),
			}

			await labrinth.versions_v3.modifyVersion(version.version_id, data)

			if (files.length > 0) {
				const uploadHandle = labrinth.versions_v3.addFilesToVersion(version.version_id, files)

				uploadHandle.onProgress((progress) => {
					uploadProgress.value = progress
				})

				await uploadHandle.promise
			}

			// Delete files that were marked for deletion
			for (const hash of filesToDelete) {
				await useBaseFetch(`version_file/${hash}?version_id=${version.version_id}`, {
					method: 'DELETE',
				})
			}

			modal.value?.hide()
			addNotification({
				title: 'Project version saved',
				text: 'The version has been successfully saved to your project.',
				type: 'success',
			})
			await invalidate()
			onSave?.()
		} catch (err: any) {
			addNotification({
				title: 'An error occurred',
				text: err.data ? err.data.description : err,
				type: 'error',
			})
		}
		isUploading.value = false
		isSubmitting.value = false
	}

	// Dynamic next button label
	function getNextLabel(currentIndex: number | null = null) {
		const currentStageIndex = currentIndex ? currentIndex : modal.value?.currentStageIndex || 0

		let nextIndex = currentStageIndex + 1
		while (nextIndex < stageConfigs.length) {
			const skip = stageConfigs[nextIndex]?.skip
			if (!skip || !resolveCtxFn(skip, contextValue)) break
			nextIndex++
		}

		const next = stageConfigs[nextIndex]
		if (!next) return 'Done'

		switch (next.id) {
			case 'add-details':
				return editingVersion.value ? 'Edit details' : 'Add details'
			case 'publication':
				return 'Review publication'
			case 'add-files':
				return editingVersion.value ? 'Edit files' : 'Add files'
			case 'add-loaders':
				return editingVersion.value ? 'Edit loaders' : 'Set loaders'
			case 'add-mc-versions':
				return editingVersion.value ? 'Edit game versions' : 'Set game versions'
			case 'add-environment':
				return editingVersion.value ? 'Edit environment' : 'Add environment'
			case 'add-changelog':
				return editingVersion.value ? 'Edit changelog' : 'Add changelog'
			case 'metadata':
				return 'Edit metadata'
			default:
				return 'Next'
		}
	}

	const saveButtonConfig = (): StageButtonConfig => ({
		label: 'Save changes',
		icon: isSubmitting.value ? SpinnerIcon : SaveIcon,
		iconPosition: 'before',
		iconClass: isSubmitting.value ? 'animate-spin' : undefined,
		color: 'brand',
		disabled: isSubmitting.value,
		onClick: () => handleSaveVersionEdits(),
	})

	const contextValue: ManageVersionContextValue = {
		// State
		draftVersion,
		filesToAdd,
		existingFilesToDelete,
		inferredVersionData,
		projectType,
		dependencyProjects,
		dependencyVersions,
		handlingNewFiles,
		projectsFetchLoading,
		suggestedDependencies,
		newDependencyProjectId,
		newDependencyType,
		newDependencyVersionId,
		newDependencyVersions,
		visibleSuggestedDependencies,
		primaryFile,
		packageIdMismatch,
		packageVersionMismatch,
		packageDifferences,
		unresolvedPackageDifferences,
		publicationReady,
		publicationDecisions,

		// Stage management
		stageConfigs,
		isSubmitting,
		isUploading,
		uploadProgress,
		modal,

		// Computed
		editingVersion,
		packageIdStatus,
		noEnvironmentProject,
		noDependenciesProject,

		// Stage helpers
		getNextLabel,
		saveButtonConfig,
		usePackageValue,
		keepPublicationValue,

		// Methods
		newDraftVersion,
		swapPrimaryFile,
		replacePrimaryFile,
		getProject,
		getVersion,
		resetNewDependency,
		addNewDependency,
		handleNewFiles,
		handleCreateVersion,
		handleSaveVersionEdits,
	}

	return contextValue
}
