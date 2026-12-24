import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

let userData = ''

vi.mock('electron', () => ({
  app: { getPath: (): string => userData, getVersion: (): string => '0.11.17' }
}))
vi.mock('@server/windows/loadingWindow', () => ({ updateLoadingStatus: vi.fn() }))
vi.mock('../../../src/main/services/apps/appValidator', () => ({
  verifyAppInstanceStructure: vi.fn()
}))

import { getCurrentVersion } from '../../../src/main/services/initialize/getVersion'
import { migrateDeskThing } from '../../../src/main/services/initialize/migrateDeskThing'

describe('migrateDeskThing', () => {
  beforeEach(() => {
    userData = mkdtempSync(join(tmpdir(), 'deskthing-'))
    writeFileSync(join(userData, 'apps.json'), '{}')
    writeFileSync(join(userData, 'application.log'), '')
  })

  afterEach(() => {
    rmSync(userData, { recursive: true, force: true })
  })

  it('keeps user data when settings.json cannot be read', async () => {
    writeFileSync(join(userData, 'settings.json'), '{"version": "0.11.1')
    await migrateDeskThing(await getCurrentVersion())
    expect(existsSync(join(userData, 'apps.json'))).toBe(true)
  })

  it('keeps user data when settings.json is missing', async () => {
    await migrateDeskThing(await getCurrentVersion())
    expect(existsSync(join(userData, 'apps.json'))).toBe(true)
  })

  it('still cleans up files from before v0.11.0', async () => {
    writeFileSync(join(userData, 'settings.json'), '{"version": "0.10.4"}')
    await migrateDeskThing(await getCurrentVersion())
    expect(existsSync(join(userData, 'application.log'))).toBe(false)
    expect(existsSync(join(userData, 'apps.json'))).toBe(true)
  })
})
