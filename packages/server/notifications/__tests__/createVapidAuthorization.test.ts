import {createPublicKey, verify} from 'crypto'
import createVapidAuthorization from '../createVapidAuthorization'
import getVapidKeys from '../getVapidKeys'
import {setVapidEnv} from './webPushTestKeys'

let restoreEnv: () => void

beforeEach(() => {
  restoreEnv = setVapidEnv()
})

afterEach(() => {
  restoreEnv()
})

const parseAuthorization = (authorization: string) => {
  const [, token, key] = authorization.match(/^vapid t=([^,]+), k=(.+)$/) ?? []
  const [header, claims, signature] = token!.split('.')
  return {
    key,
    signedPart: `${header}.${claims}`,
    signature: Buffer.from(signature!, 'base64url'),
    header: JSON.parse(Buffer.from(header!, 'base64url').toString()),
    claims: JSON.parse(Buffer.from(claims!, 'base64url').toString())
  }
}

test('signs an ES256 token for the push service’s origin that verifies with the public key', () => {
  const authorization = createVapidAuthorization('https://fcm.googleapis.com/fcm/send/abc123')
  const {key, signedPart, signature, header, claims} = parseAuthorization(authorization!)
  const publicPoint = Buffer.from(process.env.VAPID_PUBLIC_KEY!, 'base64url')
  const publicKeyObject = createPublicKey({
    format: 'jwk',
    key: {
      kty: 'EC',
      crv: 'P-256',
      x: publicPoint.subarray(1, 33).toString('base64url'),
      y: publicPoint.subarray(33, 65).toString('base64url')
    }
  })

  expect(key).toBe(process.env.VAPID_PUBLIC_KEY)
  expect(header).toEqual({typ: 'JWT', alg: 'ES256'})
  expect(claims.aud).toBe('https://fcm.googleapis.com')
  expect(claims.sub).toBe('mailto:push@example.com')
  expect(claims.exp).toBeGreaterThan(Date.now() / 1000)
  expect(claims.exp).toBeLessThanOrEqual(Date.now() / 1000 + 24 * 60 * 60)
  expect(signature.length).toBe(64)
  expect(
    verify(
      'sha256',
      Buffer.from(signedPart),
      {key: publicKeyObject, dsaEncoding: 'ieee-p1363'},
      signature
    )
  ).toBe(true)
})

test('a server without keys cannot send push', () => {
  delete process.env.VAPID_PRIVATE_KEY

  expect(getVapidKeys()).toBeNull()
  expect(createVapidAuthorization('https://fcm.googleapis.com/fcm/send/abc123')).toBeNull()
})

test('keys that are not a P-256 pair are treated as no keys, without throwing', () => {
  process.env.VAPID_PRIVATE_KEY = 'not-a-key'

  expect(getVapidKeys()).toBeNull()

  process.env.VAPID_PRIVATE_KEY = Buffer.alloc(32).toString('base64url')

  expect(getVapidKeys()).toBeNull()
})
