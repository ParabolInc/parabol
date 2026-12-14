import {createECDH, createPrivateKey, type KeyObject} from 'crypto'

const P256_PRIVATE_KEY_LENGTH = 32

const toPrivateKey = (privateKeyText: string) => {
  if (privateKeyText.includes('-----BEGIN')) {
    return createPrivateKey(privateKeyText.replace(/\\n/g, '\n'))
  }
  const privateScalar = Buffer.from(privateKeyText, 'base64url')
  if (privateScalar.length !== P256_PRIVATE_KEY_LENGTH) return null
  const keyAgreement = createECDH('prime256v1')
  keyAgreement.setPrivateKey(privateScalar)
  const publicPoint = keyAgreement.getPublicKey()
  return createPrivateKey({
    format: 'jwk',
    key: {
      kty: 'EC',
      crv: 'P-256',
      d: privateScalar.toString('base64url'),
      x: publicPoint.subarray(1, 33).toString('base64url'),
      y: publicPoint.subarray(33, 65).toString('base64url')
    }
  })
}

/** The key pair in a VAPID private key given as PEM or as its 32 bytes in base64url, or null if it is not a P-256 key */
const parseVapidPrivateKey = (
  privateKeyText: string
): {publicKey: string; privateKey: KeyObject} | null => {
  try {
    const privateKey = toPrivateKey(privateKeyText.trim())
    if (privateKey?.asymmetricKeyDetails?.namedCurve !== 'prime256v1') return null
    const {x, y} = privateKey.export({format: 'jwk'})
    if (!x || !y) return null
    const publicPoint = Buffer.concat([
      Buffer.from([4]),
      Buffer.from(x, 'base64url'),
      Buffer.from(y, 'base64url')
    ])
    return {publicKey: publicPoint.toString('base64url'), privateKey}
  } catch {
    return null
  }
}

export default parseVapidPrivateKey
