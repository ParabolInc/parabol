import bcrypt from 'bcryptjs'
import crypto from 'crypto'
import {GraphQLError} from 'graphql'
import generateUID from '../../../../generateUID'
import getKysely from '../../../../postgres/getKysely'
import type {DataLoaderWorker} from '../../../graphql'
import attemptLogin from '../attemptLogin'

const pg = getKysely()
const password = 'correct horse battery staple'
const ip = '203.0.113.7'
const userIds: string[] = []

const createUser = async () => {
  const userId = `attemptLoginUser|${generateUID()}`
  userIds.push(userId)
  const email = `${crypto.randomUUID()}@example.test`
  const localIdentity = {
    id: `${userId}:LOCAL`,
    type: 'LOCAL',
    hashedPassword: await bcrypt.hash(password, 4),
    isEmailVerified: true
  }
  await pg
    .insertInto('User')
    .values({
      id: userId,
      email,
      picture: 'https://example.com/pic.png',
      preferredName: 'Login User',
      identities: [JSON.stringify(localIdentity)]
    })
    .execute()
  return {userId, email}
}

const teamIdsLoader = (onLoad: () => Promise<unknown> = async () => {}) =>
  ({
    get: () => ({
      load: async () => {
        await onLoad()
        return []
      }
    })
  }) as unknown as DataLoaderWorker

afterAll(async () => {
  await pg.deleteFrom('User').where('id', 'in', userIds).execute()
  await pg.destroy()
})

test('a password login returns a session for an active account', async () => {
  const {userId, email} = await createUser()
  await expect(attemptLogin(email, password, ip, teamIdsLoader())).resolves.toMatchObject({
    userId,
    authToken: {sub: userId, tms: []}
  })
})

test('a password login signs no one in when the account is removed while signing in', async () => {
  const {userId, email} = await createUser()
  const removeUser = () =>
    pg.updateTable('User').set({isRemoved: true}).where('id', '=', userId).execute()
  const error = await attemptLogin(email, password, ip, teamIdsLoader(removeUser)).catch(
    (e: unknown) => e
  )
  expect(error).toBeInstanceOf(GraphQLError)
  expect(error).toMatchObject({
    message: 'This account has been removed',
    extensions: {code: 'FORBIDDEN'}
  })
})
