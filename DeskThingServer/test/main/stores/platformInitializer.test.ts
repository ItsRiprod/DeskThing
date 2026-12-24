import { beforeEach, describe, expect, it, vi } from 'vitest'

const { getSetting, startPlatform } = vi.hoisted(() => ({
  getSetting: vi.fn(),
  startPlatform: vi.fn()
}))

vi.mock('@server/utils/logger', () => ({ default: { debug: vi.fn(), error: vi.fn() } }))
vi.mock('@server/stores/storeProvider', () => ({
  storeProvider: {
    getStore: async (name: string): Promise<unknown> =>
      name === 'settingsStore' ? { getSetting } : { registerPlatform: vi.fn(), startPlatform }
  }
}))
vi.mock('../../../src/main/stores/platforms/websocket/wsPlatform', () => ({
  WebSocketPlatform: class {
    id = 'websocket'
  }
}))
vi.mock('../../../src/main/stores/platforms/superbird/adbPlatform', () => ({
  ADBPlatform: class {
    id = 'adb'
  }
}))

import { initializePlatforms } from '../../../src/main/stores/platforms/platformInitializer'

describe('initializePlatforms', () => {
  beforeEach(() => {
    startPlatform.mockClear()
  })

  it('starts both platforms on the port from the settings', async () => {
    getSetting.mockResolvedValue(9000)
    await initializePlatforms()
    expect(startPlatform).toHaveBeenCalledWith('websocket', expect.objectContaining({ port: 9000 }))
    expect(startPlatform).toHaveBeenCalledWith('adb', expect.objectContaining({ port: 9000 }))
  })

  it('falls back to 8891', async () => {
    getSetting.mockResolvedValue(undefined)
    await initializePlatforms()
    expect(startPlatform).toHaveBeenCalledWith('websocket', expect.objectContaining({ port: 8891 }))
  })
})
