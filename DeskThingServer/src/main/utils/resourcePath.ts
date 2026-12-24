import { app } from 'electron'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import logger from './logger'

export const getResourcesPath = (...pathSegments: string[]): string => {
  // In development
  if (process.env.NODE_ENV === 'development') {
    return join(process.cwd(), 'resources', ...pathSegments)
  }

  // In production - app.getAppPath() is <resources>/app.asar, so its folder already is the resources directory
  const path = join(dirname(app.getAppPath()), 'app.asar.unpacked', 'resources', ...pathSegments)

  if (!existsSync(path)) {
    logger.warn(`Resources path not found: ${path}`, {
      function: 'getResourcesPath'
    })
  }

  return path
}
