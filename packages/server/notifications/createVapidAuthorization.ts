import {sign} from 'crypto'
import ms from 'ms'
import getVapidKeys from './getVapidKeys'

// RFC 8292 lets a token live a day; push services refuse one that claims longer
const TOKEN_LIFETIME = ms('12h')

const toBase64Url = (claims: object) => Buffer.from(JSON.stringify(claims)).toString('base64url')

/** The Authorization header that tells a push service which application server is sending, per RFC 8292 */
const createVapidAuthorization = (endpoint: string) => {
  const vapidKeys = getVapidKeys()
  if (!vapidKeys) return null
  const {publicKey, privateKey, subject} = vapidKeys
  const header = toBase64Url({typ: 'JWT', alg: 'ES256'})
  const claims = toBase64Url({
    aud: new URL(endpoint).origin,
    exp: Math.floor((Date.now() + TOKEN_LIFETIME) / 1000),
    sub: subject
  })
  const signature = sign('sha256', Buffer.from(`${header}.${claims}`), {
    key: privateKey,
    dsaEncoding: 'ieee-p1363'
  }).toString('base64url')
  return `vapid t=${header}.${claims}.${signature}, k=${publicKey}`
}

export default createVapidAuthorization
