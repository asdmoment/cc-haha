/**
 * House system prompt files, resolved from the Desktop settings file.
 *
 * A shell wrapper can add `--system-prompt-file` to an interactive `claude`,
 * but nothing reaches the two spawn paths that skip the shell: Desktop
 * sessions, which the app launches itself, and the bundled CLI launcher.
 * Both read the same two settings here so one configured path covers every
 * entry point.
 *
 * Settings win nothing over explicit flags — callers apply these only when
 * the corresponding flag is absent.
 */

import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'

export type SystemPromptFileSettings = {
  systemPromptFile?: string
  appendSystemPromptFile?: string
}

const SETTING_KEYS = ['systemPromptFile', 'appendSystemPromptFile'] as const

const expandHome = (value: string): string =>
  value === '~' || value.startsWith('~/')
    ? path.join(os.homedir(), value.slice(1))
    : path.resolve(value)

/**
 * Reads synchronously: both callers resolve these while assembling arguments,
 * before any async work has a place to hang off.
 *
 * A missing settings file, unreadable JSON, or a path that no longer exists
 * yields no entry, so the caller stays on defaults. Dropping one prompt file
 * is recoverable; refusing to launch over a stale path is not.
 */
export const readSystemPromptFileSettings = (
  onSkippedPath?: (settingKey: string, resolvedPath: string) => void,
): SystemPromptFileSettings => {
  const configDir = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude')
  const settingsPath = path.join(configDir, 'cc-haha', 'settings.json')

  let parsed: Record<string, unknown>
  try {
    parsed = JSON.parse(fs.readFileSync(settingsPath, 'utf-8')) as Record<string, unknown>
  } catch {
    return {}
  }

  const resolved: SystemPromptFileSettings = {}
  for (const settingKey of SETTING_KEYS) {
    const configured = parsed[settingKey]
    if (typeof configured !== 'string' || configured.trim().length === 0) {
      continue
    }

    const candidate = expandHome(configured.trim())
    if (!fs.existsSync(candidate)) {
      onSkippedPath?.(settingKey, candidate)
      continue
    }

    resolved[settingKey] = candidate
  }

  return resolved
}
