import {createECDH, createPublicKey, generateKeyPairSync, verify} from 'crypto'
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
  const keyAgreement = createECDH('prime256v1')
  keyAgreement.setPrivateKey(Buffer.from(process.env.VAPID_PRIVATE_KEY!, 'base64url'))
  const publicPoint = keyAgreement.getPublicKey()
  const publicKeyObject = createPublicKey({
    format: 'jwk',
    key: {
      kty: 'EC',
      crv: 'P-256',
      x: publicPoint.subarray(1, 33).toString('base64url'),
      y: publicPoint.subarray(33, 65).toString('base64url')
    }
  })

  expect(key).toBe(publicPoint.toString('base64url'))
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

test('a PEM private key, with real or escaped line breaks, gives the same keys as its raw form', () => {
  const {privateKey} = generateKeyPairSync('ec', {namedCurve: 'P-256'})
  process.env.VAPID_PRIVATE_KEY = privateKey.export({format: 'jwk'}).d
  const rawPublicKey = getVapidKeys()?.publicKey

  expect(Buffer.from(rawPublicKey!, 'base64url')).toHaveLength(65)

  process.env.VAPID_PRIVATE_KEY = privateKey.export({format: 'pem', type: 'sec1'}).toString()

  expect(getVapidKeys()?.publicKey).toBe(rawPublicKey)

  process.env.VAPID_PRIVATE_KEY = privateKey
    .export({format: 'pem', type: 'pkcs8'})
    .toString()
    .replace(/\n/g, '\\n')

  expect(getVapidKeys()?.publicKey).toBe(rawPublicKey)
})

test('a private key that is not on P-256 is treated as no key, without throwing', () => {
  process.env.VAPID_PRIVATE_KEY = 'not-a-key'

  expect(getVapidKeys()).toBeNull()

  process.env.VAPID_PRIVATE_KEY = Buffer.alloc(32).toString('base64url')

  expect(getVapidKeys()).toBeNull()

  const {privateKey} = generateKeyPairSync('ec', {namedCurve: 'P-384'})
  process.env.VAPID_PRIVATE_KEY = privateKey.export({format: 'pem', type: 'pkcs8'}).toString()

  expect(getVapidKeys()).toBeNull()
})
