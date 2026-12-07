import crypto from 'crypto'
import {GraphQLError, type GraphQLResolveInfo} from 'graphql'
import getKysely from '../../../../postgres/getKysely'
import type {GQLContext} from '../../../graphql'
import emailPasswordReset from '../emailPasswordReset'

const mockSendEmail = jest.fn(async (_mail: {to: string}) => true)
jest.mock('../../../../email/getMailManager', () => ({
  __esModule: true,
  default: async () => ({sendEmail: mockSendEmail})
}))

const pg = getKysely()
const info = {} as GraphQLResolveInfo
const resolve = emailPasswordReset
if (typeof resolve !== 'function') throw new Error('resolver must be a function')
const emails: string[] = []

afterAll(async () => {
  if (emails.length > 0) {
    await pg.deleteFrom('PasswordResetRequest').where('email', 'in', emails).execute()
    await pg.deleteFrom('User').where('email', 'in', emails).execute()
  }
  await pg.destroy()
})

const createUser = async (isRemoved: boolean, identityType: 'LOCAL' | 'GOOGLE') => {
  const userId = `emailPasswordResetUser|${crypto.randomUUID()}`
  const email = `${crypto.randomUUID()}@example.test`
  emails.push(email)
  const identity =
    identityType === 'LOCAL'
      ? {
          id: `${userId}:LOCAL`,
          type: 'LOCAL',
          hashedPassword: 'password-hash',
          isEmailVerified: true
        }
      : {id: crypto.randomUUID(), type: 'GOOGLE', isEmailVerified: true}
  await pg
    .insertInto('User')
    .values({
      id: userId,
      email,
      picture: 'https://example.com/pic.png',
      preferredName: 'Reset User',
      identities: [JSON.stringify(identity)],
      isRemoved
    })
    .execute()
  return {userId, email, identity}
}

const requestResets = async (email: string, ip: string, requestCount: number) => {
  const context = {ip, dataLoader: {get: () => ({load: async () => null})}} as unknown as GQLContext
  const answers: unknown[] = []
  for (let requestIdx = 0; requestIdx < requestCount; requestIdx++) {
    const answer = await Promise.resolve(resolve({}, {email}, context, info)).catch(
      (error: unknown) => error
    )
    answers.push(
      answer instanceof GraphQLError
        ? {message: answer.message, code: answer.extensions.code}
        : answer
    )
  }
  return answers
}

const getResetRequestValidity = (email: string) =>
  pg
    .selectFrom('PasswordResetRequest')
    .select('isValid')
    .where('email', '=', email)
    .orderBy('id')
    .execute()

const getSentEmailCount = (email: string) =>
  mockSendEmail.mock.calls.filter(([mail]) => mail.to === email).length

test('a removed account answers reset requests the way an active account does', async () => {
  const activeUser = await createUser(false, 'LOCAL')
  const removedUser = await createUser(true, 'LOCAL')
  const activeAnswers = await requestResets(activeUser.email, '203.0.113.21', 4)
  const removedAnswers = await requestResets(removedUser.email, '203.0.113.22', 4)
  expect(activeAnswers).toEqual([
    {success: true},
    {success: true},
    {success: true},
    {
      message: 'Too many reset password attempts. Please try again later.',
      code: 'TOO_MANY_REQUESTS'
    }
  ])
  expect(removedAnswers).toEqual(activeAnswers)
  expect(await getResetRequestValidity(removedUser.email)).toEqual(
    await getResetRequestValidity(activeUser.email)
  )
  expect(getSentEmailCount(activeUser.email)).toBe(3)
  expect(getSentEmailCount(removedUser.email)).toBe(3)
})

test('a removed account’s reset request fails like an active account’s when the email cannot be sent', async () => {
  const activeUser = await createUser(false, 'LOCAL')
  const removedUser = await createUser(true, 'LOCAL')
  mockSendEmail.mockResolvedValueOnce(false).mockResolvedValueOnce(false)
  const activeAnswers = await requestResets(activeUser.email, '203.0.113.23', 1)
  const removedAnswers = await requestResets(removedUser.email, '203.0.113.24', 1)
  expect(activeAnswers).toEqual([
    {message: 'Unable to send the password reset email', code: 'SERVICE_UNAVAILABLE'}
  ])
  expect(removedAnswers).toEqual(activeAnswers)
})

test('a removed account gets the same sign-in hint as an active account', async () => {
  const activeUser = await createUser(false, 'GOOGLE')
  const removedUser = await createUser(true, 'GOOGLE')
  const activeAnswers = await requestResets(activeUser.email, '203.0.113.21', 1)
  const removedAnswers = await requestResets(removedUser.email, '203.0.113.22', 1)
  expect(activeAnswers).toEqual([
    {message: 'Try logging in with Google', code: 'SIGN_IN_WITH_GOOGLE'}
  ])
  expect(removedAnswers).toEqual(activeAnswers)
})
