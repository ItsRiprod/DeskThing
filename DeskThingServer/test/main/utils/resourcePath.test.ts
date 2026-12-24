import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'

const resources = join('/opt', 'DeskThing', 'resources')

vi.mock('electron', () => ({ app: { getAppPath: (): string => join(resources, 'app.asar') } }))
vi.mock('../../../src/main/utils/logger', () => ({ default: { warn: vi.fn() } }))

import { getResourcesPath } from '../../../src/main/utils/resourcePath'

describe('getResourcesPath', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('points to the unpacked resources next to app.asar', () => {
    vi.stubEnv('NODE_ENV', 'production')
    expect(getResourcesPath('scripts', 'restart_script')).toBe(
      join(resources, 'app.asar.unpacked', 'resources', 'scripts', 'restart_script')
    )
  })
})
