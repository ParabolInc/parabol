import {createDecipheriv, createECDH, hkdfSync, randomBytes} from 'crypto'

const VAPID_ENV_KEYS = ['VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', 'VAPID_SUBJECT'] as const

/** Gives this process a server key pair, as a deployment's env would, and returns how to take it away again */
export const setVapidEnv = () => {
  const savedEnv = VAPID_ENV_KEYS.map((key) => [key, process.env[key]] as const)
  const serverKeys = createECDH('prime256v1')
  serverKeys.generateKeys()
  process.env.VAPID_PUBLIC_KEY = serverKeys.getPublicKey('base64url')
  process.env.VAPID_PRIVATE_KEY = serverKeys.getPrivateKey('base64url')
  process.env.VAPID_SUBJECT = 'mailto:push@example.com'
  return () => {
    savedEnv.forEach(([key, value]) => {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    })
  }
}

export const clearVapidEnv = () => {
  VAPID_ENV_KEYS.forEach((key) => {
    delete process.env[key]
  })
}

/** Reads a push message the way the browser that owns these keys would, per RFC 8291 */
export const decryptWebPushMessage = (
  message: Buffer,
  receiverPrivateKey: Buffer,
  authSecret: Buffer
) => {
  const salt = message.subarray(0, 16)
  const keyIdLength = message.readUInt8(20)
  const senderPublicKey = message.subarray(21, 21 + keyIdLength)
  const ciphertext = message.subarray(21 + keyIdLength, -16)
  const receiver = createECDH('prime256v1')
  receiver.setPrivateKey(receiverPrivateKey)
  const keyInfo = Buffer.concat([
    Buffer.from('WebPush: info\0'),
    receiver.getPublicKey(),
    senderPublicKey
  ])
  const keyMaterial = Buffer.from(
    hkdfSync('sha256', receiver.computeSecret(senderPublicKey), authSecret, keyInfo, 32)
  )
  const contentKey = Buffer.from(
    hkdfSync('sha256', keyMaterial, salt, Buffer.from('Content-Encoding: aes128gcm\0'), 16)
  )
  const nonce = Buffer.from(
    hkdfSync('sha256', keyMaterial, salt, Buffer.from('Content-Encoding: nonce\0'), 12)
  )
  const decipher = createDecipheriv('aes-128-gcm', contentKey, nonce)
  decipher.setAuthTag(message.subarray(-16))
  const padded = Buffer.concat([decipher.update(ciphertext), decipher.final()])
  return padded.subarray(0, padded.lastIndexOf(2)).toString()
}

/** A browser's side of a push subscription */
export const makeBrowserKeys = () => {
  const browser = createECDH('prime256v1')
  browser.generateKeys()
  const authSecret = randomBytes(16)
  return {
    p256dh: browser.getPublicKey('base64url'),
    auth: authSecret.toString('base64url'),
    decrypt: (message: Buffer) =>
      decryptWebPushMessage(message, browser.getPrivateKey(), authSecret)
  }
}
