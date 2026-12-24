import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'
import { hostname, networkInterfaces } from 'node:os'
import { resolve, sep } from 'node:path'

const isLocalName = (name: string): boolean =>
  name === 'localhost' || name === '::1' || name.startsWith('127.')

const getHostname = (host: string): string | undefined => {
  try {
    return new URL(`http://${host}`).hostname.replace(/^\[|\]$/g, '')
  } catch {
    return undefined
  }
}

/**
 * Checks that the request was sent to this computer: by IP address or by its own name
 */
export const isKnownHost = (host: string | undefined): boolean => {
  const name = host && getHostname(host)
  if (!name) return false
  const computer = hostname().toLowerCase().split('.')[0]
  return (
    isLocalName(name) || isIP(name) !== 0 || name === computer || name.startsWith(`${computer}.`)
  )
}

/**
 * Checks the page that sent the request. Accepted are the client on the device (file://), pages
 * served from this computer and requests that don't come from a page.
 */
export const isKnownOrigin = (origin: string | undefined, host: string | undefined): boolean => {
  if (!origin || origin === 'file://') return true
  try {
    const name = new URL(origin).hostname.replace(/^\[|\]$/g, '')
    return name !== '' && (isLocalName(name) || (!!host && name === getHostname(host)))
  } catch {
    return false
  }
}

/**
 * Joins a path and returns undefined if the result isn't in the base folder
 */
export const joinInside = (base: string, ...parts: string[]): string | undefined => {
  const path = resolve(base, ...parts)
  return path.startsWith(resolve(base) + sep) ? path : undefined
}

/**
 * App, image and task names from the url have to be a single folder or file name
 */
export const isPlainName = (name: string): boolean =>
  !['', '.', '..'].includes(name) && !/[/\\:\0]/.test(name)

export const isImagePath = (path: string): boolean =>
  /\.(svg|png|jpe?g|gif|webp|ico|bmp)$/i.test(path)

/**
 * Checks if a url leads back to this computer
 */
const isThisComputer = async (url: URL): Promise<boolean> => {
  const name = url.hostname.replace(/^\[|\]$/g, '')
  if (isLocalName(name)) return true

  const own = Object.values(networkInterfaces()).flatMap((net) => net?.map((n) => n.address) ?? [])
  const addresses = isIP(name)
    ? [name]
    : (await lookup(name, { all: true })).map((entry) => entry.address)

  return addresses.some((address) => {
    const plain = address.replace(/^::ffff:/, '')
    return isLocalName(plain) || plain === '0.0.0.0' || plain === '::' || own.includes(plain)
  })
}

/**
 * Fetches a resource for a client. From this computer only images are passed on, like the covers
 * of a local media server. Returns undefined if the resource can't be passed on.
 */
export const fetchResource = async (rawUrl: string): Promise<Response | undefined> => {
  const url = new URL(rawUrl)
  if (!['http:', 'https:'].includes(url.protocol)) return undefined

  const response = await fetch(url)
  const isLocal = (await isThisComputer(url)) || (await isThisComputer(new URL(response.url)))
  if (isLocal && !response.headers.get('content-type')?.startsWith('image/')) {
    await response.body?.cancel()
    return undefined
  }
  return response
}
