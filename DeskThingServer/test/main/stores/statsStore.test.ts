import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const register = vi.hoisted(() => vi.fn(async () => ({ success: true })))

vi.mock('@server/services/stats/statsFetchWrapper', () => ({
  DeskThingStats: Object.assign(
    vi.fn(() => ({ register })),
    { readPrivateKey: vi.fn(async () => 'key') }
  )
}))
vi.mock('@server/utils/machineId', () => ({
  getMachineId: vi.fn(async () => ({ clientId: 'id', privateKey: 'k', publicKey: 'p' }))
}))
vi.mock('@server/utils/logger', () => ({
  default: { info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() }
}))

import { StatsStore } from '../../../src/main/stores/statsStore'

describe('StatsStore', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    register.mockClear()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('registers only once stats are turned on', async () => {
    const on = vi.fn()
    const stats = new StatsStore({ getSetting: async () => false, on } as never)
    await stats.initialize()
    expect(register).not.toHaveBeenCalled()

    await on.mock.calls[0][1](true)
    expect(register).toHaveBeenCalledTimes(1)
  })

  it('registers at start when stats are already on', async () => {
    const stats = new StatsStore({ getSetting: async () => true, on: vi.fn() } as never)
    await stats.initialize()
    expect(register).toHaveBeenCalledTimes(1)
  })
})
