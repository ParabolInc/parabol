import getKysely from '../postgres/getKysely'
import {createRemovedUser, getTestEmail, sendIntranet, signUp} from './common'

const EMAIL_PASSWORD_RESET = `
  mutation EmailPasswordReset($email: ID!) {
    emailPasswordReset(email: $email) {
      success
    }
  }
`

test('Email password reset', async () => {
  const {email} = await signUp()

  const passwordReset = await sendIntranet({
    query: EMAIL_PASSWORD_RESET,
    variables: {
      email
    }
  })

  expect(passwordReset).toMatchObject({
    data: {
      emailPasswordReset: {
        success: true
      }
    }
  })
})

test('Email password reset for an unknown email fails with NOT_FOUND', async () => {
  const passwordReset = await sendIntranet({
    query: EMAIL_PASSWORD_RESET,
    variables: {email: getTestEmail()}
  })

  expect(passwordReset).toMatchObject({
    data: null,
    errors: [{extensions: {code: 'NOT_FOUND'}}]
  })
})

test('Email password reset for a removed account answers and writes like an active account', async () => {
  const email = getTestEmail()
  const userId = await createRemovedUser(email)
  const passwordReset = await sendIntranet({query: EMAIL_PASSWORD_RESET, variables: {email}})
  expect(passwordReset).toEqual({data: {emailPasswordReset: {success: true}}})
  const pg = getKysely()
  expect(
    await pg
      .selectFrom('PasswordResetRequest')
      .select('isValid')
      .where('email', '=', email)
      .execute()
  ).toEqual([{isValid: true}])
  const {identities} = await pg
    .selectFrom('User')
    .select('identities')
    .where('id', '=', userId)
    .executeTakeFirstOrThrow()
  expect(identities).toEqual([
    expect.objectContaining({id: `${userId}:LOCAL`, type: 'LOCAL', isEmailVerified: false})
  ])
})
