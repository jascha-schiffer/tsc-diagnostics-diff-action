import * as core from '@actions/core'
import * as exec from '@actions/exec'
import { detect } from 'detect-package-manager'

import * as gitUtils from './utils/git.js'
import * as typescriptUtils from './utils/typescript.js'
import * as markdownUtils from './utils/markdown.js'
import * as githubUtils from './utils/github.js'

export async function run(): Promise<void> {
  core.info('Starting...')

  const baseBranch = core.getInput('base-branch') || 'main'
  const threshold = parseInt(core.getInput('threshold'), 10) || 300 // ms
  const customCommand = core.getInput('custom-command') || undefined
  const directory = core.getInput('directory') || '.'
  const nodeOptions = core.getInput('node-options') || undefined
  const extended = core.getBooleanInput('extended')

  const shouldLeaveComment = core.getBooleanInput('leave-comment')
  const githubToken: string | undefined =
    core.getInput('github-token') || undefined

  try {
    const packageManager = await detect()
    core.debug(`package manager: ${packageManager}`)

    const command =
      customCommand ??
      (await typescriptUtils.buildDefaultCommand(packageManager, extended))

    const newResult = await exec.getExecOutput(command, [], {
      cwd: directory,
      env: { NODE_OPTIONS: nodeOptions ?? '' }
    })
    if (!newResult.stdout.includes('Check time') && customCommand) {
      throw new Error(
        `Custom command '${customCommand}' does not output '--extendedDiagnostics' or '--diagnostics' flag. Please add it to your command.`
      )
    }

    await gitUtils.fetch(githubToken, baseBranch)
    await gitUtils.cmd([], 'checkout', baseBranch)

    core.debug(`installing dependencies with ${packageManager}`)
    if (packageManager === 'yarn') {
      await exec.exec('yarn')
    } else if (packageManager === 'npm') {
      await exec.exec('npm', ['install'])
    } else if (packageManager === 'pnpm') {
      await exec.exec('pnpm', ['install'])
    } else {
      throw new Error(
        `Package manager ${packageManager} is not supported. Please use yarn, npm or pnpm`
      )
    }

    const previousResult = await exec.getExecOutput(command)

    const diff = markdownUtils.compareDiagnostics(
      previousResult.stdout,
      newResult.stdout,
      threshold,
      extended
    )

    core.info(diff)
    if (shouldLeaveComment) {
      if (!githubToken) {
        throw new Error(
          `'github-token' is not set. Please give API token to send commit comment`
        )
      }
      await githubUtils.leaveComment(diff, githubToken, extended)
    }

    core.info('Finished!')
  } catch (error) {
    if (error instanceof Error) core.setFailed(error.message)
  }
}
