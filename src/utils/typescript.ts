import * as exec from '@actions/exec'
import * as core from '@actions/core'

export async function buildDefaultCommand(
  packageManager: string,
  directory: string,
  extended: boolean
): Promise<string> {
  const prefix = (
    await exec.getExecOutput(`cd ${directory} && ${packageManager} prefix`)
  ).stdout.trim()

  const tsc = `${prefix}/node_modules/.bin/tsc`
  core.debug(`tsc: ${tsc}, bin: ${prefix}, directory: ${directory}`)

  return `${tsc} ${
    extended ? '--extendedDiagnostics' : '--diagnostics'
  } --incremental false`
}
