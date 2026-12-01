import { spawnSync } from 'node:child_process'

const [mode, ...extraArgs] = process.argv.slice(2)

if (extraArgs.length > 0 || (mode !== undefined && mode !== 'maintenance')) {
	console.error('Usage: pnpm web:dev [maintenance]')
	process.exit(1)
}

const child = spawnSync(
	'pnpm',
	['exec', 'turbo', 'run', 'dev', '--filter=@shroudedit/frontend'],
	{
		env: {
			...process.env,
			NUXT_PUBLIC_MAINTENANCE_MODE: mode === 'maintenance' ? 'true' : 'false',
		},
		stdio: 'inherit',
		shell: process.platform === 'win32',
	},
)

if (child.error) throw child.error
process.exit(child.status ?? 1)
