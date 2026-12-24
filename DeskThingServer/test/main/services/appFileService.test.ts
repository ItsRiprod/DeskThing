import { beforeEach, describe, expect, it, vi } from 'vitest'

let file = '{}'

vi.mock('../../../src/main/services/files/fileService', () => ({
  readFromFile: vi.fn(async () => JSON.parse(file)),
  writeToFile: vi.fn(async (data) => {
    file = JSON.stringify(data)
  }),
  deleteFile: vi.fn()
}))
vi.mock('../../../src/main/services/apps/appValidator', () => ({
  verifyAppInstanceStructure: vi.fn(),
  sanitizeAppStructure: vi.fn()
}))
vi.mock('@server/utils/logger', () => ({
  default: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), log: vi.fn() }
}))

import { purgeAppConfig, setAppData } from '../../../src/main/services/files/appFileService'

describe('appFileService', () => {
  beforeEach(() => {
    file = JSON.stringify({
      audio: { name: 'audio', running: false },
      clock: { name: 'clock', running: false }
    })
  })

  it('keeps the changes of two apps saved at the same time', async () => {
    await Promise.all([
      setAppData({ name: 'audio', running: true }),
      setAppData({ name: 'clock', running: true })
    ])
    expect(JSON.parse(file)).toMatchObject({ audio: { running: true }, clock: { running: true } })
  })

  it('still saves after a change that failed', async () => {
    const failed = expect(purgeAppConfig('missing')).rejects.toThrow('not found')
    await setAppData({ name: 'audio', running: true })
    await failed
    expect(JSON.parse(file).audio.running).toBe(true)
  })
})
