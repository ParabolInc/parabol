import crypto from 'crypto'
import {GraphQLError, type GraphQLResolveInfo} from 'graphql'
import generateUID from '../../../../generateUID'
import getKysely from '../../../../postgres/getKysely'
import type {GQLContext} from '../../../graphql'
import verifyEmail from '../verifyEmail'

const pg = getKysely()
const info = {} as GraphQLResolveInfo
const resolve = verifyEmail
if (typeof resolve !== 'function') throw new Error('resolver must be a function')
const emails: string[] = []

afterAll(async () => {
  if (emails.length > 0) {
    await pg.deleteFrom('EmailVerification').where('email', 'in', emails).execute()
    await pg.deleteFrom('User').where('email', 'in', emails).execute()
  }
  await pg.destroy()
})

test('verifying an email signs no one in when the account is removed while signing in', async () => {
  const userId = `verifyEmailUser|${generateUID()}`
  const email = `${crypto.randomUUID()}@example.test`
  emails.push(email)
  const localIdentity = {
    id: `${userId}:LOCAL`,
    type: 'LOCAL',
    hashedPassword: 'password-hash',
    isEmailVerified: false
  }
  await pg
    .insertInto('User')
    .values({
      id: userId,
      email,
      picture: 'https://example.com/pic.png',
      preferredName: 'Verify User',
      identities: [JSON.stringify(localIdentity)]
    })
    .execute()
  const verificationToken = crypto.randomUUID()
  await pg
    .insertInto('EmailVerification')
    .values({email, token: verificationToken, expiration: new Date(Date.now() + 60_000)})
    .execute()
  const setCookie = jest.fn()
  const context = {
    request: {cookieStore: {set: setCookie}},
    dataLoader: {
      get: () => ({
        load: async () => {
          await pg.updateTable('User').set({isRemoved: true}).where('id', '=', userId).execute()
          return []
        }
      })
    }
  } as unknown as GQLContext
  const error = await Promise.resolve(resolve({}, {verificationToken}, context, info)).catch(
    (e: unknown) => e
  )
  expect(error).toBeInstanceOf(GraphQLError)
  expect(error).toMatchObject({
    message: 'This account has been removed',
    extensions: {code: 'FORBIDDEN'}
  })
  expect(context.authToken).toBeUndefined()
  expect(setCookie).not.toHaveBeenCalled()
})
