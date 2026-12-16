import dns from 'dns/promises'
import http from 'http'
import type {AddressInfo} from 'net'

// A dev server allows every address, so these check the guard a production build runs
Object.assign(globalThis, {__PRODUCTION__: true})

// SSRF_ALLOWED_HOSTS is read when the module loads, so each scenario needs a fresh copy
const loadFetchUntrusted = (allowedHosts?: string) => {
  jest.resetModules()
  if (allowedHosts === undefined) {
    delete process.env.SSRF_ALLOWED_HOSTS
  } else {
    process.env.SSRF_ALLOWED_HOSTS = allowedHosts
  }
  return require('../fetchUntrusted') as typeof import('../fetchUntrusted')
}

// A loopback server stands in for a self-hosted integration on a private network. Reaching it at all
// requires the allowlist, which is what makes it a usable fixture for the rest of the behavior.
const LOOPBACK_HOSTS = 'localhost,127.0.0.1'

describe('fetchUntrusted', () => {
  let server: http.Server
  let port: number
  let authSeenByServer: string | null
  let rateLimitedCalls: number

  beforeAll(async () => {
    server = http.createServer((req, res) => {
      const path = req.url ?? '/'
      const json = (body: unknown) => {
        res.writeHead(200, {'Content-Type': 'application/json'})
        res.end(JSON.stringify(body))
      }
      const redirect = (location: string) => {
        res.writeHead(302, {location})
        res.end()
      }

      switch (path) {
        case '/ok':
          return json({ok: true})
        case '/no-type':
          res.writeHead(200)
          return res.end('body without a content-type')
        case '/big':
          // content-length is present, so the declared-size pre-check should fire
          res.writeHead(200, {'Content-Type': 'text/plain'})
          return res.end('x'.repeat(100_000))
        case '/big-chunked': {
          // no content-length, so only the streaming cap can stop this
          res.writeHead(200, {'Content-Type': 'text/plain'})
          for (let i = 0; i < 10; i++) res.write('x'.repeat(10_000))
          return res.end()
        }
        case '/rate-limited':
          rateLimitedCalls++
          if (rateLimitedCalls === 1) {
            res.writeHead(429, {'retry-after': '1'})
            return res.end()
          }
          return json({ok: true})
        case '/redirect-once':
          return redirect('/ok')
        case '/redirect-twice':
          return redirect('/redirect-once')
        case '/redirect-same-origin':
          return redirect('/echo-auth')
        case '/redirect-cross-origin':
          return redirect(`http://localhost:${port}/echo-auth`)
        case '/redirect-to-blocked':
          return redirect(`http://127.0.0.1:${port}/ok`)
        case '/redirect-to-file':
          return redirect('file:///etc/passwd')
        case '/echo-auth':
          authSeenByServer = req.headers.authorization ?? null
          return json({auth: req.headers.authorization ?? null})
        default:
          res.writeHead(404)
          return res.end()
      }
    })
    await new Promise<void>((resolve) => server.listen(0, resolve))
    port = (server.address() as AddressInfo).port
  })

  afterAll(async () => {
    // keepAlive sockets would otherwise hold the server open
    server.closeAllConnections()
    await new Promise((resolve) => server.close(resolve))
  })

  beforeEach(() => {
    authSeenByServer = null
    rateLimitedCalls = 0
  })

  const get = (
    mod: typeof import('../fetchUntrusted'),
    path: string,
    maxSize = 1_000_000,
    options?: Parameters<(typeof mod)['fetchUntrusted']>[2],
    host = '127.0.0.1'
  ) => mod.fetchUntrusted(`http://${host}:${port}${path}`, maxSize, options)

  describe('SSRF guard', () => {
    test('blocks a private IP when the allowlist is empty', async () => {
      expect(await get(loadFetchUntrusted(), '/ok')).toBe(null)
    })

    test('connects when the host is allowlisted', async () => {
      const res = await get(loadFetchUntrusted(LOOPBACK_HOSTS), '/ok')
      expect(res?.buffer.toString()).toBe('{"ok":true}')
      expect(res?.contentType).toBe('application/json')
    })

    test('rejects non-http protocols, which the ponyfill would otherwise resolve', async () => {
      const mod = loadFetchUntrusted(LOOPBACK_HOSTS)
      expect(await mod.fetchUntrusted('file:///etc/passwd', 1_000_000)).toBe(null)
      expect(await mod.fetchUntrusted('data:text/plain,hello', 1_000_000)).toBe(null)
    })

    test('blocks a redirect that leaves the allowlist', async () => {
      // 'localhost' is allowlisted, the literal 127.0.0.1 it redirects to is not
      const mod = loadFetchUntrusted('localhost')
      expect(
        await get(mod, '/redirect-to-blocked', 1_000_000, {maxRedirects: 2}, 'localhost')
      ).toBe(null)
    })

    test('blocks a redirect to a non-http protocol', async () => {
      const mod = loadFetchUntrusted(LOOPBACK_HOSTS)
      expect(await get(mod, '/redirect-to-file', 1_000_000, {maxRedirects: 2})).toBe(null)
    })

    describe('a hostname', () => {
      const INTERNAL_HOSTNAME = 'gitlab.corp.example'
      const resolveToLoopback = () => {
        jest.spyOn(dns, 'resolve6').mockRejectedValue(new Error('queryAaaa ENODATA'))
        return jest.spyOn(dns, 'resolve4').mockResolvedValue(['127.0.0.1'])
      }

      afterEach(() => {
        jest.restoreAllMocks()
      })

      test('is blocked when it resolves to a private address', async () => {
        resolveToLoopback()
        const mod = loadFetchUntrusted()
        expect(await get(mod, '/echo-auth', 1_000_000, undefined, INTERNAL_HOSTNAME)).toBe(null)
        await expect(
          mod.requestUntrusted(`http://${INTERNAL_HOSTNAME}:${port}/echo-auth`)
        ).rejects.toMatchObject({extensions: {code: 'BAD_USER_INPUT'}})
        expect(authSeenByServer).toBe(null)
      })

      test('is looked up once per connection, not on every request', async () => {
        const resolve4 = resolveToLoopback()
        const mod = loadFetchUntrusted(INTERNAL_HOSTNAME)
        const fetched = await get(mod, '/ok', 1_000_000, undefined, INTERNAL_HOSTNAME)
        const requested = await mod.requestUntrusted(`http://${INTERNAL_HOSTNAME}:${port}/ok`)
        expect(fetched?.buffer.toString()).toBe('{"ok":true}')
        expect(await requested.json()).toEqual({ok: true})
        expect(resolve4).toHaveBeenCalledTimes(1)
      })

      test('is looked up once for a burst of connections', async () => {
        const resolve4 = resolveToLoopback()
        const mod = loadFetchUntrusted(INTERNAL_HOSTNAME)
        const responses = await Promise.all(
          Array.from({length: 5}, () =>
            mod.requestUntrusted(`http://${INTERNAL_HOSTNAME}:${port}/ok`)
          )
        )
        expect(await Promise.all(responses.map((response) => response.json()))).toEqual(
          Array(5).fill({ok: true})
        )
        expect(resolve4).toHaveBeenCalledTimes(1)
      })
    })
  })

  describe('redirects', () => {
    test('refuses to follow by default', async () => {
      expect(await get(loadFetchUntrusted(LOOPBACK_HOSTS), '/redirect-once')).toBe(null)
    })

    test('follows within the budget', async () => {
      const res = await get(loadFetchUntrusted(LOOPBACK_HOSTS), '/redirect-once', 1_000_000, {
        maxRedirects: 1
      })
      expect(res?.buffer.toString()).toBe('{"ok":true}')
    })

    test('caps the number of hops', async () => {
      const mod = loadFetchUntrusted(LOOPBACK_HOSTS)
      expect(await get(mod, '/redirect-twice', 1_000_000, {maxRedirects: 1})).toBe(null)
      expect(
        (await get(mod, '/redirect-twice', 1_000_000, {maxRedirects: 2}))?.buffer.toString()
      ).toBe('{"ok":true}')
    })

    test('keeps Authorization on a same-origin hop', async () => {
      const mod = loadFetchUntrusted(LOOPBACK_HOSTS)
      await get(mod, '/redirect-same-origin', 1_000_000, {
        maxRedirects: 1,
        headers: {Authorization: 'Bearer secret'}
      })
      expect(authSeenByServer).toBe('Bearer secret')
    })

    test('strips Authorization on a cross-origin hop', async () => {
      const mod = loadFetchUntrusted(LOOPBACK_HOSTS)
      const res = await get(mod, '/redirect-cross-origin', 1_000_000, {
        maxRedirects: 1,
        headers: {Authorization: 'Bearer secret'}
      })
      expect(res?.buffer.toString()).toBe('{"auth":null}')
      expect(authSeenByServer).toBe(null)
    })
  })

  describe('response handling', () => {
    test('enforces maxSize via the declared content-length', async () => {
      expect(await get(loadFetchUntrusted(LOOPBACK_HOSTS), '/big', 1000)).toBe(null)
    })

    test('enforces maxSize while streaming a chunked body', async () => {
      expect(await get(loadFetchUntrusted(LOOPBACK_HOSTS), '/big-chunked', 1000)).toBe(null)
    })

    test('truncates past the declared content-length when asked to', async () => {
      const res = await get(loadFetchUntrusted(LOOPBACK_HOSTS), '/big', 1000, {
        onOverflow: 'truncate'
      })
      expect(res?.buffer.toString()).toBe('x'.repeat(1000))
    })

    test('truncates a chunked body when asked to', async () => {
      const res = await get(loadFetchUntrusted(LOOPBACK_HOSTS), '/big-chunked', 1000, {
        onOverflow: 'truncate'
      })
      expect(res?.buffer.toString()).toBe('x'.repeat(1000))
    })

    test('accepts a body under maxSize', async () => {
      const res = await get(loadFetchUntrusted(LOOPBACK_HOSTS), '/big-chunked', 1_000_000)
      expect(res?.size).toBe(100_000)
    })

    test('rejects a response with no Content-Type', async () => {
      expect(await get(loadFetchUntrusted(LOOPBACK_HOSTS), '/no-type')).toBe(null)
    })

    test('rejects a non-2xx response', async () => {
      expect(await get(loadFetchUntrusted(LOOPBACK_HOSTS), '/missing')).toBe(null)
    })

    test('retries once on 429 and honors Retry-After', async () => {
      const res = await get(loadFetchUntrusted(LOOPBACK_HOSTS), '/rate-limited')
      expect(res?.buffer.toString()).toBe('{"ok":true}')
      expect(rateLimitedCalls).toBe(2)
    }, 10_000)
  })

  describe('postUntrusted', () => {
    const post = (mod: typeof import('../fetchUntrusted'), host: string) =>
      mod.postUntrusted(`http://${host}:${port}/echo-auth`, {body: '{}'})

    test('blocks a private IP when the allowlist is empty', async () => {
      expect(await post(loadFetchUntrusted(), '127.0.0.1')).toBe(null)
    })

    test('connects when the exact IP is allowlisted', async () => {
      const res = await post(loadFetchUntrusted('127.0.0.1'), '127.0.0.1')
      expect(res?.status).toBe(200)
      expect(res?.headers.get('content-type')).toBe('application/json')
      expect(await res?.json()).toEqual({auth: null})
    })

    test('connects when a CIDR range covers the IP', async () => {
      expect((await post(loadFetchUntrusted('127.0.0.0/8'), '127.0.0.1'))?.status).toBe(200)
    })

    test('connects when the hostname is allowlisted', async () => {
      expect((await post(loadFetchUntrusted('localhost'), 'localhost'))?.status).toBe(200)
    })

    test('still blocks a private host that is not on the allowlist', async () => {
      expect(await post(loadFetchUntrusted('mattermost.internal,10.0.0.0/8'), '127.0.0.1')).toBe(
        null
      )
    })
  })

  describe('requestUntrusted', () => {
    const request = (mod: typeof import('../fetchUntrusted'), path: string) =>
      mod.requestUntrusted(`http://127.0.0.1:${port}${path}`, {
        headers: {Authorization: 'Bearer token'}
      })

    test("refuses a private IP as the configuring user's mistake when the allowlist is empty", async () => {
      await expect(request(loadFetchUntrusted(), '/echo-auth')).rejects.toMatchObject({
        extensions: {code: 'BAD_USER_INPUT'}
      })
      expect(authSeenByServer).toBe(null)
    })

    test("sends the caller's request when the host is allowlisted", async () => {
      const res = await request(loadFetchUntrusted(LOOPBACK_HOSTS), '/echo-auth')
      expect(await res.json()).toEqual({auth: 'Bearer token'})
    })

    test('returns a redirect instead of following it', async () => {
      const res = await request(loadFetchUntrusted(LOOPBACK_HOSTS), '/redirect-same-origin')
      expect(res.status).toBe(302)
      expect(authSeenByServer).toBe(null)
    })

    // isExpectedError decides what counts against the availability SLO. It has to come from the same module
    // registry as fetchUntrusted, or its GraphQLError is a different class
    const loadIsExpectedError = () =>
      (require('../isExpectedError') as typeof import('../isExpectedError')).default

    test('reports a server that refuses the connection as unavailable, not as a server fault', async () => {
      const closedServer = http.createServer()
      await new Promise<void>((resolve) => closedServer.listen(0, resolve))
      const closedPort = (closedServer.address() as AddressInfo).port
      await new Promise((resolve) => closedServer.close(resolve))

      const mod = loadFetchUntrusted(LOOPBACK_HOSTS)
      const error = await mod.requestUntrusted(`http://127.0.0.1:${closedPort}/`).catch((e) => e)
      expect(error).toMatchObject({
        message: "Parabol can't reach 127.0.0.1",
        extensions: {code: 'SERVICE_UNAVAILABLE'}
      })
      expect(loadIsExpectedError()(error)).toBe(true)
    })

    test('reports a server whose name does not resolve as unavailable, not as a server fault', async () => {
      const mod = loadFetchUntrusted(LOOPBACK_HOSTS)
      const error = await mod.requestUntrusted('http://gitlab.example.invalid/').catch((e) => e)
      expect(error).toMatchObject({
        message: "Parabol can't reach gitlab.example.invalid",
        extensions: {code: 'SERVICE_UNAVAILABLE'}
      })
      expect(loadIsExpectedError()(error)).toBe(true)
    })
  })
})
