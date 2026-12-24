import { beforeEach, describe, expect, it, vi } from 'vitest'

const { flash, parentPort } = vi.hoisted(() => ({
  flash: vi.fn(),
  parentPort: { on: vi.fn(), postMessage: vi.fn() }
}))

vi.mock('worker_threads', () => ({ parentPort, default: { parentPort } }))
vi.mock('flashthing', () => ({
  FlashThing: class {
    flash = flash
  }
}))

import '../../../src/main/processes/flashProcess'

const onMessage = parentPort.on.mock.calls[0][1]

describe('flashProcess', () => {
  beforeEach(() => {
    parentPort.postMessage.mockClear()
  })

  it('reports a finished flash as complete', async () => {
    flash.mockResolvedValueOnce(undefined)
    await onMessage({ type: 'operation', request: 'start' })
    await vi.waitFor(() =>
      expect(parentPort.postMessage).toHaveBeenCalledWith({
        type: 'operation',
        request: 'complete'
      })
    )
  })

  it('reports a failed flash as killed', async () => {
    flash.mockRejectedValueOnce(new Error('device disconnected'))
    await onMessage({ type: 'operation', request: 'start' })
    await vi.waitFor(() =>
      expect(parentPort.postMessage).toHaveBeenCalledWith({ type: 'operation', request: 'killed' })
    )
    expect(parentPort.postMessage).toHaveBeenCalledTimes(1)
  })
})
