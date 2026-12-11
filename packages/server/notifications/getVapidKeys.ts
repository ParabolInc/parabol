import {createPrivateKey, type KeyObject} from 'crypto'
import appOrigin from '../appOrigin'
import {Logger} from '../utils/Logger'

interface VapidKeys {
  /** The application server key browsers subscribe with, an uncompressed P-256 point in base64url */
  publicKey: string
  privateKey: KeyObject
  /** How a push service can reach whoever runs this server */
  subject: string
}

const P256_PUBLIC_KEY_LENGTH = 65
const P256_PRIVATE_KEY_LENGTH = 32

let lastRead: {publicKey: string; rawPrivateKey: string; keys: VapidKeys | null} | undefined

const readKeys = (publicKey: string, rawPrivateKey: string): VapidKeys | null => {
  const publicPoint = Buffer.from(publicKey, 'base64url')
  const privateScalar = Buffer.from(rawPrivateKey, 'base64url')
  if (
    publicPoint.length !== P256_PUBLIC_KEY_LENGTH ||
    privateScalar.length !== P256_PRIVATE_KEY_LENGTH
  ) {
    Logger.warn('VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY are not a P-256 key pair in base64url')
    return null
  }
  try {
    const privateKey = createPrivateKey({
      format: 'jwk',
      key: {
        kty: 'EC',
        crv: 'P-256',
        d: rawPrivateKey,
        x: publicPoint.subarray(1, 33).toString('base64url'),
        y: publicPoint.subarray(33, 65).toString('base64url')
      }
    })
    return {publicKey, privateKey, subject: process.env.VAPID_SUBJECT || appOrigin}
  } catch (e) {
    Logger.warn('VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY do not belong together', e)
    return null
  }
}

/** Null when this server has no usable VAPID keys, which means it cannot send browser push at all */
const getVapidKeys = (): VapidKeys | null => {
  const {VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY} = process.env
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) return null
  if (lastRead?.publicKey !== VAPID_PUBLIC_KEY || lastRead.rawPrivateKey !== VAPID_PRIVATE_KEY) {
    lastRead = {
      publicKey: VAPID_PUBLIC_KEY,
      rawPrivateKey: VAPID_PRIVATE_KEY,
      keys: readKeys(VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY)
    }
  }
  return lastRead.keys
}

export default getVapidKeys
