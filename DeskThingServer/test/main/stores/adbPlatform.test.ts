import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const adb = vi.hoisted(() => ({
  getDevices: vi.fn(),
  openPort: vi.fn(),
  getDeviceVersion: vi.fn(),
  getDeviceUSID: vi.fn(),
  getDeviceMacBT: vi.fn(),
  getDeviceBrightness: vi.fn(),
  getSupervisorStatus: vi.fn(async () => ({})),
  getDeviceManifest: vi.fn()
}))

vi.mock('electron', () => ({
  app: { getPath: (): string => '/', getVersion: (): string => '0.11.17' }
}))
vi.mock('@server/utils/logger', () => ({
  default: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() }
}))
vi.mock('@server/services/events/progressBus', () => ({
  progressBus: {
    start: vi.fn(() => vi.fn()),
    startOperation: vi.fn(),
    complete: vi.fn(),
    error: vi.fn(),
    incrementProgress: vi.fn()
  }
}))
vi.mock('@server/stores/storeProvider', () => ({
  storeProvider: {
    getStore: vi
      .fn()
      .mockResolvedValue({ getSetting: vi.fn().mockResolvedValue(true), on: vi.fn() })
  }
}))
vi.mock('../../../src/main/stores/platforms/superbird/adbService', () => ({
  ADBService: class {
    constructor() {
      Object.assign(this, adb)
    }
  }
}))

import { ADBPlatform } from '../../../src/main/stores/platforms/superbird/adbPlatform'

const nextPoll = (): Promise<unknown> => vi.advanceTimersByTimeAsync(30000)

describe('ADBPlatform', () => {
  let platform: ADBPlatform

  beforeEach(async () => {
    vi.useFakeTimers()
    adb.openPort.mockReset()
    adb.getDevices.mockResolvedValue(['car1'])
    platform = new ADBPlatform()
    await platform.start({ port: 8891 } as never)
  })

  afterEach(async () => {
    await platform.stop()
    vi.useRealTimers()
  })

  it('opens the port once while the device stays plugged in', async () => {
    await nextPoll()
    await nextPoll()
    expect(adb.openPort).toHaveBeenCalledTimes(1)
  })

  it('opens the port again after the device was unplugged', async () => {
    adb.getDevices.mockResolvedValue([])
    await nextPoll()
    adb.getDevices.mockResolvedValue(['car1'])
    await nextPoll()
    expect(adb.openPort).toHaveBeenCalledTimes(2)
    expect(platform.getClients()).toHaveLength(1)
  })

  it('opens the port of a device swapped for another one', async () => {
    adb.getDevices.mockResolvedValue(['car2'])
    await nextPoll()
    expect(adb.openPort).toHaveBeenLastCalledWith('car2', 8891)
  })

  it('tries again when the port could not be opened', async () => {
    adb.getDevices.mockResolvedValue(['car1', 'car2'])
    adb.openPort.mockRejectedValueOnce(new Error('device offline'))
    await nextPoll()
    await nextPoll()
    expect(adb.openPort).toHaveBeenCalledTimes(3)
    expect(platform.getClients()).toHaveLength(2)
  })

  it('keeps the other devices when one is refreshed', async () => {
    adb.getDevices.mockResolvedValue(['car1', 'car2'])
    await nextPoll()
    await platform.refreshClient('car1', true)
    expect(platform.getClients().map((client) => client.clientId)).toEqual(['car2', 'car1'])
  })
})
