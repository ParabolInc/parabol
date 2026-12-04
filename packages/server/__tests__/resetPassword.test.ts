import base64url from 'base64url'
import crypto from 'crypto'
import faker from 'faker'
import getKysely from '../postgres/getKysely'
import {sendPublic, signUp} from './common'

test('An expired reset token fails with CONFLICT', async () => {
  const {email} = await signUp()
  const resetToken = base64url.encode(crypto.randomBytes(48))
  const tokenHash = crypto.createHash('sha256').update(resetToken).digest('hex')
  await getKysely()
    .insertInto('PasswordResetRequest')
    .values({ip: '127.0.0.1', email, tokenHash, isValid: false})
    .execute()

  const result = await sendPublic({
    query: `
      mutation ResetPassword($token: ID!, $newPassword: String!) {
        resetPassword(token: $token, newPassword: $newPassword) {
          userId
        }
      }
    `,
    variables: {token: resetToken, newPassword: faker.internet.password(20)}
  })

  expect(result).toMatchObject({
    data: null,
    errors: [{message: 'Reset token expired', extensions: {code: 'CONFLICT'}}]
  })
})
