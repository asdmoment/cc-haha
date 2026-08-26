import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import * as fs from 'node:fs/promises'
import * as os from 'node:os'
import * as path from 'node:path'
import { readSystemPromptFileSettings } from './systemPromptFileSettings.js'

describe('readSystemPromptFileSettings', () => {
  let tmpDir: string
  let originalConfigDir: string | undefined

  const writeSettings = async (settings: Record<string, unknown>): Promise<void> => {
    await fs.mkdir(path.join(tmpDir, 'cc-haha'), { recursive: true })
    await fs.writeFile(
      path.join(tmpDir, 'cc-haha', 'settings.json'),
      JSON.stringify(settings),
      'utf-8',
    )
  }

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'cc-haha-system-prompt-settings-'))
    originalConfigDir = process.env.CLAUDE_CONFIG_DIR
    process.env.CLAUDE_CONFIG_DIR = tmpDir
  })

  afterEach(async () => {
    if (originalConfigDir === undefined) delete process.env.CLAUDE_CONFIG_DIR
    else process.env.CLAUDE_CONFIG_DIR = originalConfigDir
    await fs.rm(tmpDir, { recursive: true, force: true })
  })

  test('resolves both configured files', async () => {
    const systemPromptPath = path.join(tmpDir, 'system.md')
    const appendPromptPath = path.join(tmpDir, 'append.md')
    await fs.writeFile(systemPromptPath, 'house rules', 'utf-8')
    await fs.writeFile(appendPromptPath, 'house addendum', 'utf-8')
    await writeSettings({
      systemPromptFile: systemPromptPath,
      appendSystemPromptFile: appendPromptPath,
    })

    expect(readSystemPromptFileSettings()).toEqual({
      systemPromptFile: systemPromptPath,
      appendSystemPromptFile: appendPromptPath,
    })
  })

  test('expands a leading ~ against the home directory', async () => {
    const relativeName = `.cc-haha-system-prompt-test-${process.pid}.md`
    const homePath = path.join(os.homedir(), relativeName)
    await fs.writeFile(homePath, 'house rules', 'utf-8')
    try {
      await writeSettings({ systemPromptFile: `~/${relativeName}` })
      expect(readSystemPromptFileSettings().systemPromptFile).toBe(homePath)
    } finally {
      await fs.rm(homePath, { force: true })
    }
  })

  test('skips a path that no longer exists and reports it', async () => {
    const missing = path.join(tmpDir, 'deleted-yesterday.md')
    await writeSettings({ systemPromptFile: missing })

    const skipped: Array<[string, string]> = []
    const resolved = readSystemPromptFileSettings((key, resolvedPath) => {
      skipped.push([key, resolvedPath])
    })

    expect(resolved.systemPromptFile).toBeUndefined()
    expect(skipped).toEqual([['systemPromptFile', missing]])
  })

  test('ignores blank values', async () => {
    await writeSettings({ systemPromptFile: '   ', appendSystemPromptFile: '' })
    expect(readSystemPromptFileSettings()).toEqual({})
  })

  test('returns nothing when the settings file is absent', () => {
    expect(readSystemPromptFileSettings()).toEqual({})
  })

  test('returns nothing when the settings file is not valid JSON', async () => {
    await fs.mkdir(path.join(tmpDir, 'cc-haha'), { recursive: true })
    await fs.writeFile(path.join(tmpDir, 'cc-haha', 'settings.json'), '{ not json', 'utf-8')
    expect(readSystemPromptFileSettings()).toEqual({})
  })
})
