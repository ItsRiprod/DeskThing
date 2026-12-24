import express from 'express'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createServer, get, Server } from 'node:http'
import { AddressInfo } from 'node:net'
import { hostname, tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { ExpressServer } from '../../../src/main/stores/platforms/websocket/expressWorker'
import {
  isKnownHost,
  isKnownOrigin,
  isPlainName,
  joinInside
} from '../../../src/main/stores/platforms/websocket/requestChecks'

const portOf = (server: Server): number => (server.address() as AddressInfo).port

describe('request checks', () => {
  it('accepts the names and addresses of this computer', () => {
    const computer = hostname().split('.')[0]
    expect(isKnownHost('localhost:8891')).toBe(true)
    expect(isKnownHost('192.168.1.10:8891')).toBe(true)
    expect(isKnownHost('[::1]:8891')).toBe(true)
    expect(isKnownHost(`${computer}:8891`)).toBe(true)
    expect(isKnownHost(`${computer}.local:8891`)).toBe(true)
    expect(isKnownHost('example.com')).toBe(false)
    expect(isKnownHost(undefined)).toBe(false)
  })

  it('accepts the client and pages served from this computer', () => {
    expect(isKnownOrigin(undefined, 'localhost:8891')).toBe(true)
    expect(isKnownOrigin('file://', 'localhost:8891')).toBe(true)
    expect(isKnownOrigin('http://localhost:5173', 'localhost:8891')).toBe(true)
    expect(isKnownOrigin('http://192.168.1.10:8891', '192.168.1.10:8891')).toBe(true)
    expect(isKnownOrigin('https://example.com', 'localhost:8891')).toBe(false)
  })

  it('keeps names and paths in their folder', () => {
    const base = join(tmpdir(), 'apps')
    expect(isPlainName('cover.png')).toBe(true)
    expect(isPlainName(join('images', 'cover.png'))).toBe(false)
    expect(joinInside(base, 'images/cover.png')).toBe(join(base, 'images', 'cover.png'))
    expect(joinInside(base, tmpdir())).toBeUndefined()
  })
})

describe('ExpressServer', () => {
  const userData = mkdtempSync(join(tmpdir(), 'deskthing-'))
  const appDir = join(userData, 'apps', 'testapp')
  let server: ExpressServer
  let media: Server
  let url = ''

  const status = async (path: string, headers = {}): Promise<number> =>
    (await fetch(url + path, { headers })).status

  beforeAll(async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    for (const dir of ['client', 'server', 'icons', 'images/tasks']) {
      mkdirSync(join(appDir, dir), { recursive: true })
    }
    mkdirSync(join(userData, 'thumbnails'))
    writeFileSync(join(appDir, 'client', 'index.html'), '<html></html>')
    writeFileSync(join(appDir, 'server', 'data.json'), '{}')
    writeFileSync(join(appDir, 'icons', 'testapp.svg'), '<svg></svg>')
    writeFileSync(join(appDir, 'manifest.json'), '{}')
    writeFileSync(join(appDir, 'images', 'cover.png'), '')
    writeFileSync(join(appDir, 'images', 'tasks', 'step.jpg'), '')
    writeFileSync(join(userData, 'thumbnails', 'song.jpg'), '')

    server = new ExpressServer(express(), userData, 0)
    server.initializeServer()
    const http = server.getServer() as Server
    if (!http.listening) await new Promise((resolve) => http.once('listening', resolve))
    url = `http://127.0.0.1:${portOf(http)}`

    media = createServer((req, res) => {
      res.setHeader('Content-Type', req.url === '/cover' ? 'image/png' : 'text/html')
      res.end('content')
    })
    await new Promise<void>((resolve) => media.listen(0, '127.0.0.1', resolve))
  })

  afterAll(async () => {
    await server.shutdown()
    media.close()
    rmSync(userData, { recursive: true, force: true })
    vi.restoreAllMocks()
  })

  it('serves the files of an app', async () => {
    expect(await status('/app/testapp/')).toBe(200)
    expect(await status('/gen/testapp/data.json')).toBe(200)
    expect(await status('/icons/testapp/icons/testapp.svg')).toBe(200)
    expect(await status('/resource/icons/testapp/icons/testapp.svg?url')).toBe(200)
    expect(await status('/resource/image/testapp/cover.png')).toBe(200)
    expect(await status('/resource/task/testapp/step')).toBe(200)
    expect(await status('/resource/thumbnail/song')).toBe(200)
  })

  it('only serves images as icons', async () => {
    expect(await status('/icons/testapp/manifest.json')).toBe(404)
  })

  it('answers the client and refuses other websites', async () => {
    const client = await fetch(`${url}/gen/testapp/data.json`, { headers: { Origin: 'file://' } })
    expect(client.status).toBe(200)
    expect(client.headers.get('access-control-allow-origin')).toBe('file://')
    expect(await status('/gen/testapp/data.json', { Origin: 'https://example.com' })).toBe(403)
  })

  it('refuses requests sent to another host name', async () => {
    const code = await new Promise((resolve) =>
      get(`${url}/gen/testapp/data.json`, { headers: { Host: 'example.com' } }, (res) => {
        res.resume()
        resolve(res.statusCode)
      })
    )
    expect(code).toBe(403)
  })

  it('passes on images from this computer, but no other content', async () => {
    const proxy = (path: string): Promise<number> =>
      status(`/proxy/v1?url=${encodeURIComponent(`http://127.0.0.1:${portOf(media)}${path}`)}`)
    expect(await proxy('/cover')).toBe(200)
    expect(await proxy('/page')).toBe(403)
  })
})
