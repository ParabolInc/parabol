import type {HttpRequest, HttpResponse} from 'uWebSockets.js'
import ms from 'ms'

const mockWarn = jest.fn()
jest.mock('../Logger', () => ({Logger: {warn: (...args: unknown[]) => mockWarn(...args)}}))

const PUBLIC_ENV = {PROTO: 'https', HOST: 'parabol.example.com', PORT: '3000'}
const LOCAL_ENV = {PROTO: 'https', HOST: 'localhost', PORT: '3000'}

// appOrigin reads the env when it loads, so each env needs a fresh copy of the module
const loadReject = (env: typeof PUBLIC_ENV) => {
  jest.resetModules()
  Object.assign(process.env, env)
  const {default: rejectCrossOriginRequest} =
    require('../rejectCrossOriginRequest') as typeof import('../rejectCrossOriginRequest')
  return (headers: Record<string, string>) => {
    const sent: string[] = []
    const res = {
      writeStatus: (status: string) => {
        sent.push(status)
        return res
      },
      end: () => {
        sent.push('end')
        return res
      }
    }
    const req = {getHeader: (name: string) => headers[name] ?? ''}
    const isRejected = rejectCrossOriginRequest(
      res as unknown as HttpResponse,
      req as unknown as HttpRequest
    )
    return {isRejected, sent}
  }
}

type Case = [name: string, env: typeof PUBLIC_ENV, headers: Record<string, string>]

const host = 'parabol.example.com'
const origin = 'https://parabol.example.com'

// a page at an address other than HOST, behind a proxy that rewrites Host
const getOtherAddressCases = (fetchModes: string[]) =>
  fetchModes.map(
    (fetchMode): Case => [
      `same-origin at an address other than HOST when Sec-Fetch-Mode is "${fetchMode}"`,
      PUBLIC_ENV,
      {
        host: 'web:3000',
        origin: 'https://parabol.example.net',
        'sec-fetch-site': 'same-origin',
        'sec-fetch-mode': fetchMode
      }
    ]
  )

test.each<Case>([
  ['a foreign origin', PUBLIC_ENV, {host, origin: 'https://www.example.org'}],
  ['another subdomain', PUBLIC_ENV, {host, origin: 'https://www.example.com'}],
  ['a null origin', PUBLIC_ENV, {host, origin: 'null'}],
  ['an unparseable origin', PUBLIC_ENV, {host, origin: 'parabol.example.com'}],
  ['another port', PUBLIC_ENV, {host, origin: `${origin}:8443`}],
  ['a host that starts like ours', PUBLIC_ENV, {host, origin: `${origin}.example.org`}],
  ['a host that ends like ours', PUBLIC_ENV, {host, origin: 'https://my-parabol.example.com'}],
  ['http on our https host', PUBLIC_ENV, {host, origin: 'http://parabol.example.com'}],
  ['same-site without an Origin', PUBLIC_ENV, {host, 'sec-fetch-site': 'same-site'}],
  ['cross-site without an Origin', PUBLIC_ENV, {host, 'sec-fetch-site': 'cross-site'}],
  ['cross-site with our origin', PUBLIC_ENV, {host, origin, 'sec-fetch-site': 'cross-site'}],
  ['http on a LAN address', LOCAL_ENV, {host: '192.0.2.1:3000', origin: 'http://192.0.2.1:3000'}],
  [
    'another port on localhost',
    LOCAL_ENV,
    {host: 'localhost:3000', origin: 'https://localhost:8080'}
  ],
  [
    'the default port on localhost',
    LOCAL_ENV,
    {host: 'localhost:3000', origin: 'https://localhost'}
  ],
  ...getOtherAddressCases(['', 'no-cors', 'navigate'])
])('refuses %s', (_name, env, headers) => {
  expect(loadReject(env)(headers)).toEqual({isRejected: true, sent: ['403 Forbidden', 'end']})
})

test.each<Case>([
  ['our own origin', PUBLIC_ENV, {host, origin}],
  ['neither header', PUBLIC_ENV, {host}],
  ['same-origin with our origin', PUBLIC_ENV, {host, origin, 'sec-fetch-site': 'same-origin'}],
  ['same-origin without an Origin', PUBLIC_ENV, {host, 'sec-fetch-site': 'same-origin'}],
  ['a rewritten Host', PUBLIC_ENV, {host: 'web:3000', origin}],
  [
    'a rewritten Host when PROTO is http behind a proxy that handles TLS',
    {...PUBLIC_ENV, PROTO: 'http'},
    {host: 'web:3000', origin}
  ],
  [
    'a rewritten Host when HOST has a port',
    {...PUBLIC_ENV, HOST: 'parabol.example.com:8443'},
    {host: 'web:3000', origin: `${origin}:8443`}
  ],
  [
    'a rewritten Host on localhost, where PORT is not part of HOST',
    LOCAL_ENV,
    {host: 'web:3000', origin: 'https://localhost:3000'}
  ],
  ['a public port the proxy keeps', PUBLIC_ENV, {host: `${host}:8443`, origin: `${origin}:8443`}],
  ['https on a LAN address', LOCAL_ENV, {host: '192.0.2.1:3000', origin: 'https://192.0.2.1:3000'}],
  ...['localhost:3000', '127.0.0.1:3000', '[::1]:3000'].map(
    (loopbackHost): Case => [
      `http on ${loopbackHost}`,
      LOCAL_ENV,
      {host: loopbackHost, origin: `http://${loopbackHost}`}
    ]
  ),
  ...getOtherAddressCases(['cors', 'websocket'])
])('allows %s', (_name, env, headers) => {
  expect(loadReject(env)(headers)).toEqual({isRejected: false, sent: []})
  expect(mockWarn).not.toHaveBeenCalled()
})

describe('logging', () => {
  beforeEach(() => {
    jest.useFakeTimers()
  })
  afterEach(() => {
    jest.useRealTimers()
  })

  test('a refusal logs Origin, Host and Sec-Fetch-Site, and nothing else', () => {
    loadReject(PUBLIC_ENV)({
      host: 'web:3000',
      origin: 'https://www.example.com',
      'sec-fetch-site': 'same-site',
      cookie: 'a=b',
      authorization: 'Bearer c',
      'x-forwarded-for': '192.0.2.1'
    })
    expect(mockWarn.mock.calls).toEqual([
      [
        expect.any(String),
        {
          extras: {
            origin: 'https://www.example.com',
            host: 'web:3000',
            secFetchSite: 'same-site'
          }
        }
      ]
    ])
  })

  test('refusals log at most once a minute, whichever origin they come from', () => {
    const reject = loadReject(PUBLIC_ENV)
    const refuseMany = () => {
      for (let i = 0; i < 100; i++) {
        expect(reject({host, origin: `https://${i}.example.org`}).isRejected).toBe(true)
      }
    }
    refuseMany()
    expect(mockWarn).toHaveBeenCalledTimes(1)
    jest.advanceTimersByTime(ms('1m') - 1)
    refuseMany()
    expect(mockWarn).toHaveBeenCalledTimes(1)
    jest.advanceTimersByTime(1)
    refuseMany()
    expect(mockWarn).toHaveBeenCalledTimes(2)
  })
})
