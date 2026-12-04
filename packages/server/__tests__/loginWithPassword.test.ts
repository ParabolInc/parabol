import faker from 'faker'
import getKysely from '../postgres/getKysely'
import {createRemovedUser, getTestEmail, sendPublic, signUpWithPasswordMutation} from './common'

const LOGIN_WITH_PASSWORD = `
      mutation LoginWithPasswordMutation($email: ID!, $password: String!) {
        loginWithPassword(email: $email, password: $password) {
          userId
        }
      }
    `

test('Login after signup', async () => {
  const {email, password} = await signUpWithPasswordMutation(getTestEmail())

  const login = await sendPublic({
    query: `
      mutation LoginWithPasswordMutation($email: ID!, $password: String!) {
        loginWithPassword(email: $email, password: $password) {
          user {
            tms
            id
            email
            picture
            preferredName
            createdAt
            lastSeenAt
          }
        }
      }
    `,
    variables: {email, password}
  })
  expect(login).toMatchObject({
    cookie: expect.anything(),
    data: {
      loginWithPassword: {
        user: {
          id: expect.anything(),
          email
        }
      }
    }
  })
  const lastSeenAt = Date.parse(login.data.loginWithPassword.user.lastSeenAt)
  expect(lastSeenAt).toBeGreaterThan(Date.now() - 1000 * 60) // lastSeenAt should be more recent than 1 minute ago
  expect(lastSeenAt).toBeLessThan(Date.now())
})

test('A wrong password fails the login with UNAUTHENTICATED', async () => {
  const {email} = await signUpWithPasswordMutation(getTestEmail())

  const login = await sendPublic({
    query: LOGIN_WITH_PASSWORD,
    variables: {email, password: 'not-the-password'}
  })

  expect(login).toMatchObject({
    data: null,
    errors: [{message: 'Invalid email or password', extensions: {code: 'UNAUTHENTICATED'}}]
  })
})

test('A removed account cannot log in, even with its password', async () => {
  const email = getTestEmail()
  const password = faker.internet.password(20)
  await createRemovedUser(email, password)
  const login = await sendPublic({query: LOGIN_WITH_PASSWORD, variables: {email, password}})
  expect(login).toMatchObject({
    data: null,
    errors: [{message: 'This account has been removed', extensions: {code: 'FORBIDDEN'}}]
  })
  expect(login.cookie).toBeUndefined()
})

test('A removed account answers a wrong password like any account', async () => {
  const email = getTestEmail()
  await createRemovedUser(email, faker.internet.password(20))
  const login = await sendPublic({
    query: LOGIN_WITH_PASSWORD,
    variables: {email, password: 'not-the-password'}
  })
  expect(login).toMatchObject({
    data: null,
    errors: [{message: 'Invalid email or password', extensions: {code: 'UNAUTHENTICATED'}}]
  })
  await getKysely().deleteFrom('FailedAuthRequest').where('email', '=', email).execute()
})
