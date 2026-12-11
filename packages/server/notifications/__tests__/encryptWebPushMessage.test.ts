import encryptWebPushMessage, {MAX_WEB_PUSH_PLAINTEXT_LENGTH} from '../encryptWebPushMessage'
import {decryptWebPushMessage, makeBrowserKeys} from './webPushTestKeys'

// RFC 8291, section 5 and appendix A
const rfcExample = {
  plaintext: 'When I grow up, I want to be a watermelon',
  receiverPublicKey:
    'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
  receiverPrivateKey: 'q1dXpw3UpT5VOmu_cf_v6ih07Aems3njxI-JWgLcM94',
  authSecret: 'BTBZMqHH6r4Tts7J_aSIgg',
  senderPrivateKey: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw',
  salt: 'DGv6ra1nlYgDCS1FRnbzlw',
  message:
    'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27ml' +
    'mlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPT' +
    'pK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN'
}

test('reproduces the encrypted message of the RFC 8291 example byte for byte', () => {
  const message = encryptWebPushMessage(
    Buffer.from(rfcExample.plaintext),
    {p256dh: rfcExample.receiverPublicKey, auth: rfcExample.authSecret},
    {
      senderPrivateKey: Buffer.from(rfcExample.senderPrivateKey, 'base64url'),
      salt: Buffer.from(rfcExample.salt, 'base64url')
    }
  )

  expect(message.toString('base64url')).toBe(rfcExample.message)
  expect(
    decryptWebPushMessage(
      message,
      Buffer.from(rfcExample.receiverPrivateKey, 'base64url'),
      Buffer.from(rfcExample.authSecret, 'base64url')
    )
  ).toBe(rfcExample.plaintext)
})

test('a message made with a fresh key and salt decrypts with the browser’s keys', () => {
  const {decrypt, ...browserKeys} = makeBrowserKeys()
  const plaintext = JSON.stringify({title: 'Retro started', url: '/meet/abc'})

  const firstMessage = encryptWebPushMessage(Buffer.from(plaintext), browserKeys)
  const secondMessage = encryptWebPushMessage(Buffer.from(plaintext), browserKeys)

  expect(decrypt(firstMessage)).toBe(plaintext)
  expect(firstMessage.equals(secondMessage)).toBe(false)
})

test('refuses a message too long for one record', () => {
  const {decrypt: _decrypt, ...browserKeys} = makeBrowserKeys()

  expect(() =>
    encryptWebPushMessage(Buffer.alloc(MAX_WEB_PUSH_PLAINTEXT_LENGTH + 1), browserKeys)
  ).toThrow('at most')
  expect(
    encryptWebPushMessage(Buffer.alloc(MAX_WEB_PUSH_PLAINTEXT_LENGTH), browserKeys).length
  ).toBe(86 + 4096)
})
