import {createCipheriv, createECDH, hkdfSync, randomBytes} from 'crypto'

const RECORD_SIZE = 4096
const TAG_LENGTH = 16
const LAST_RECORD_DELIMITER = Buffer.from([2])
// Push services refuse a message over about 4 KB, and the whole message must fit one record
export const MAX_WEB_PUSH_PLAINTEXT_LENGTH = RECORD_SIZE - TAG_LENGTH - LAST_RECORD_DELIMITER.length

export interface WebPushKeys {
  /** The browser's public key, an uncompressed P-256 point in base64url */
  p256dh: string
  /** The browser's authentication secret, 16 bytes in base64url */
  auth: string
}

interface MessageKeys {
  /** A fresh key pair per message, unless a test pins it */
  senderPrivateKey?: Buffer
  salt?: Buffer
}

const hkdf = (salt: Buffer, keyMaterial: Buffer, info: Buffer, length: number) =>
  Buffer.from(hkdfSync('sha256', keyMaterial, salt, info, length))

/** The body of a push message, encrypted for one browser as RFC 8291 says, in the aes128gcm coding of RFC 8188 */
const encryptWebPushMessage = (
  plaintext: Buffer,
  {p256dh, auth}: WebPushKeys,
  messageKeys: MessageKeys = {}
) => {
  if (plaintext.length > MAX_WEB_PUSH_PLAINTEXT_LENGTH) {
    throw new Error(`A push message holds at most ${MAX_WEB_PUSH_PLAINTEXT_LENGTH} bytes`)
  }
  const receiverPublicKey = Buffer.from(p256dh, 'base64url')
  const authSecret = Buffer.from(auth, 'base64url')
  const salt = messageKeys.salt ?? randomBytes(16)
  const sender = createECDH('prime256v1')
  if (messageKeys.senderPrivateKey) {
    sender.setPrivateKey(messageKeys.senderPrivateKey)
  } else {
    sender.generateKeys()
  }
  const senderPublicKey = sender.getPublicKey()
  const sharedSecret = sender.computeSecret(receiverPublicKey)
  const keyInfo = Buffer.concat([
    Buffer.from('WebPush: info\0'),
    receiverPublicKey,
    senderPublicKey
  ])
  const keyMaterial = hkdf(authSecret, sharedSecret, keyInfo, 32)
  const contentKey = hkdf(salt, keyMaterial, Buffer.from('Content-Encoding: aes128gcm\0'), 16)
  const nonce = hkdf(salt, keyMaterial, Buffer.from('Content-Encoding: nonce\0'), 12)
  const cipher = createCipheriv('aes-128-gcm', contentKey, nonce)
  const ciphertext = Buffer.concat([
    cipher.update(plaintext),
    cipher.update(LAST_RECORD_DELIMITER),
    cipher.final(),
    cipher.getAuthTag()
  ])
  const recordSize = Buffer.alloc(4)
  recordSize.writeUInt32BE(RECORD_SIZE)
  const header = Buffer.concat([
    salt,
    recordSize,
    Buffer.from([senderPublicKey.length]),
    senderPublicKey
  ])
  return Buffer.concat([header, ciphertext])
}

export default encryptWebPushMessage
