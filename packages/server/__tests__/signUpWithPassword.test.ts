import faker from 'faker'
import {createRemovedUser, getTestEmail, SIGNUP_WITH_PASSWORD_MUTATION, sendPublic} from './common'

test('Signing up with a removed account’s email and password fails with FORBIDDEN', async () => {
  const email = getTestEmail()
  const password = faker.internet.password(20)
  await createRemovedUser(email, password)
  const signUp = await sendPublic({
    query: SIGNUP_WITH_PASSWORD_MUTATION,
    variables: {email, password, pseudoId: null, invitationToken: null, params: ''}
  })
  expect(signUp).toMatchObject({
    data: null,
    errors: [{message: 'This account has been removed', extensions: {code: 'FORBIDDEN'}}]
  })
  expect(signUp.cookie).toBeUndefined()
})
