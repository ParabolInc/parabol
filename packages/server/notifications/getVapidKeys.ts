import type {KeyObject} from 'crypto'
import appOrigin from '../appOrigin'
import {Logger} from '../utils/Logger'
import parseVapidPrivateKey from './parseVapidPrivateKey'

interface VapidKeys {
  /** The application server key browsers subscribe with, an uncompressed P-256 point in base64url */
  publicKey: string
  privateKey: KeyObject
  /** How a push service can reach whoever runs this server */
  subject: string
}

let lastRead: {privateKeyText: string; keys: VapidKeys | null} | undefined

const readKeys = (privateKeyText: string): VapidKeys | null => {
  const keyPair = parseVapidPrivateKey(privateKeyText)
  if (!keyPair) {
    Logger.warn('VAPID_PRIVATE_KEY is not a P-256 private key, as PEM or as 32 bytes in base64url')
    return null
  }
  return {...keyPair, subject: process.env.VAPID_SUBJECT || appOrigin}
}

/** Null when this server has no usable VAPID key, which means it cannot send browser push at all */
const getVapidKeys = (): VapidKeys | null => {
  const {VAPID_PRIVATE_KEY} = process.env
  if (!VAPID_PRIVATE_KEY) return null
  if (lastRead?.privateKeyText !== VAPID_PRIVATE_KEY) {
    lastRead = {privateKeyText: VAPID_PRIVATE_KEY, keys: readKeys(VAPID_PRIVATE_KEY)}
  }
  return lastRead.keys
}

export default getVapidKeys
