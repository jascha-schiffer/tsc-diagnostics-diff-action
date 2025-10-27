import * as core from '@actions/core'

type Diagnostics = {
  [key: string]: {
    value: number
    unit: 's' | '' | 'K'
  }
}

function parseDiagnostics(input: string): Diagnostics {
  const diagnostics: Diagnostics = {}
  const lines = input.split('\n')

  for (const line of lines) {
    const parts = line.split(':')
    if (parts.length === 2) {
      const key = parts[0].trim()
      const value = parts[1].trim()
      if (value.endsWith('s')) {
        diagnostics[key] = {
          value: parseFloat(value.replace('s', '')),
          unit: 's'
        }
      } else if (value.endsWith('K')) {
        diagnostics[key] = {
          value: parseInt(value.replace('K', ''), 10),
          unit: 'K'
        }
      } else {
        diagnostics[key] = {
          value: parseInt(value, 10),
          unit: ''
        }
      }
    }
  }

  return diagnostics
}

export function compareDiagnostics(
  prev: string,
  current: string,
  threshold: number,
  extended = false
): string {
  const previousDiagnostics = parseDiagnostics(prev)
  const currentDiagnostics = parseDiagnostics(current)
  core.debug(JSON.stringify(currentDiagnostics))

  let markdown = `## ${extended ? 'Extended' : ''} Diagnostics Comparison:\n\n`
  markdown += `<details><summary>Click to expand</summary>\n\n`
  markdown += '| Metric | Previous | New | Status |\n'
  markdown += '| --- | --- | --- | --- |\n'

  for (const key in currentDiagnostics) {
    core.debug(`key: ${key}`)
    const prevValue = previousDiagnostics[key] || 0
    const currentValue = currentDiagnostics[key] || 0

    const diff = currentValue.value - prevValue.value

    let diffPercentage =
      currentValue.value !== 0 ? (diff / currentValue.value) * 100 : 0

    if (isNaN(diffPercentage)) diffPercentage = 0

    const shouldApplyThreshold = key.toLowerCase().includes('time')
    const isWithinThreshold = Math.abs(diff) * 1000 <= threshold

    let status = ''
    if (diff === 0) {
      status = '±'
    } else if (shouldApplyThreshold && isWithinThreshold) {
      status = '±'
    } else {
      status = diff > 0 ? '▲' : '▼'
    }

    markdown += `| ${key} | ${prevValue.value}${prevValue.unit} | ${
      currentValue.value
    }${currentValue.unit} | ${status} (${
      diffPercentage > 0 ? '+' : ''
    }${diffPercentage.toFixed(2)}%) |\n`
  }

  markdown += '</details>\n\n'

  return markdown
}
