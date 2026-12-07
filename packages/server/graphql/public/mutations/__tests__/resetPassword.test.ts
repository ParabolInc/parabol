import crypto from 'crypto'
import {GraphQLError, type GraphQLResolveInfo} from 'graphql'
import sleep from 'parabol-client/utils/sleep'
import getKysely from '../../../../postgres/getKysely'
import type {GQLContext} from '../../../graphql'
import resetPassword from '../resetPassword'

jest.mock('parabol-client/utils/sleep', () => ({__esModule: true, default: jest.fn()}))
jest.mock('../../../../utils/blacklistJWT', () => ({blacklistJWT: jest.fn()}))
jest.mock('../../../../utils/loadPasswordStrength', () => ({
  __esModule: true,
  default: async () => () => undefined
}))
jest.mock('bcryptjs', () => ({__esModule: true, default: {hash: async () => 'new-password-hash'}}))

const pg = getKysely()
const info = {} as GraphQLResolveInfo
const resolve = resetPassword
if (typeof resolve !== 'function') throw new Error('resolver must be a function')
const emails: string[] = []

const createResetRequest = async () => {
  const userId = `resetPasswordUser|${crypto.randomUUID()}`
  const email = `${crypto.randomUUID()}@example.test`
  emails.push(email)
  const localIdentity = {
    id: `${userId}:LOCAL`,
    type: 'LOCAL',
    hashedPassword: 'old-password-hash',
    isEmailVerified: true
  }
  await pg
    .insertInto('User')
    .values({
      id: userId,
      email,
      picture: 'https://example.com/pic.png',
      preferredName: 'Reset User',
      identities: [JSON.stringify(localIdentity)]
    })
    .execute()
  const token = crypto.randomBytes(48).toString('base64url')
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex')
  await pg
    .insertInto('PasswordResetRequest')
    .values({ip: '203.0.113.7', email, tokenHash})
    .execute()
  return {userId, token, tokenHash, localIdentity}
}

const removeUser = (userId: string) =>
  pg.updateTable('User').set({isRemoved: true}).where('id', '=', userId).execute()

const reset = (token: string, onLoadTeamIds: () => Promise<unknown> = async () => {}) => {
  const setCookie = jest.fn()
  const context = {
    authToken: null,
    request: {cookieStore: {set: setCookie}},
    dataLoader: {
      get: () => ({
        load: async () => {
          await onLoadTeamIds()
          return []
        }
      })
    }
  } as unknown as GQLContext
  const result = resolve({}, {token, newPassword: 'unused-new-password'}, context, info)
  return {context, setCookie, result}
}

const expectAccountRemovedError = (error: unknown) => {
  expect(error).toBeInstanceOf(GraphQLError)
  expect(error).toMatchObject({
    message: 'This account has been removed',
    extensions: {code: 'FORBIDDEN'}
  })
}

afterAll(async () => {
  await pg.deleteFrom('PasswordResetRequest').where('email', 'in', emails).execute()
  await pg.deleteFrom('User').where('email', 'in', emails).execute()
  await pg.destroy()
})

test('a reset signs the account in once it finishes', async () => {
  const {userId, token} = await createResetRequest()
  const {context, setCookie, result} = reset(token)
  await expect(Promise.resolve(result)).resolves.toEqual({userId})
  expect(sleep).toHaveBeenCalledWith(2000)
  expect(context.authToken).toMatchObject({sub: userId, tms: []})
  expect(setCookie).toHaveBeenCalled()
})

test('a reset token for a removed account signs no one in and changes nothing', async () => {
  const {userId, token, localIdentity} = await createResetRequest()
  await removeUser(userId)
  const {context, setCookie, result} = reset(token)
  const error = await Promise.resolve(result).catch((e: unknown) => e)
  expectAccountRemovedError(error)
  expect(sleep).not.toHaveBeenCalled()
  expect(context.authToken).toBeNull()
  expect(setCookie).not.toHaveBeenCalled()
  const {identities} = await pg
    .selectFrom('User')
    .select('identities')
    .where('id', '=', userId)
    .executeTakeFirstOrThrow()
  expect(identities).toEqual([localIdentity])
})

test('a reset signs no one in when the account is removed while it waits', async () => {
  const {userId, token} = await createResetRequest()
  jest.mocked(sleep).mockImplementationOnce(async () => {
    await removeUser(userId)
  })
  const {context, setCookie, result} = reset(token)
  const error = await Promise.resolve(result).catch((e: unknown) => e)
  expectAccountRemovedError(error)
  expect(context.authToken).toBeNull()
  expect(setCookie).not.toHaveBeenCalled()
})

test('a reset signs no one in when the account is removed while signing in', async () => {
  const {userId, token} = await createResetRequest()
  const {context, setCookie, result} = reset(token, () => removeUser(userId))
  const error = await Promise.resolve(result).catch((e: unknown) => e)
  expectAccountRemovedError(error)
  expect(context.authToken).toBeNull()
  expect(setCookie).not.toHaveBeenCalled()
})
