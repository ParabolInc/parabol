import {parse, subscribe} from 'graphql'
import AuthToken from '../../../../database/types/AuthToken'
import buildSupportTestSchema from '../../../../support/__tests__/buildSupportTestSchema'
import getPubSub from '../../../../utils/getPubSub'
import getRedis from '../../../../utils/getRedis'
import supportSubscription from '../supportSubscription'

const schema = buildSupportTestSchema({Subscription: {supportSubscription}})
const SUPPORT_SUBSCRIPTION = parse('subscription { supportSubscription { fieldName } }')
const staffToken = new AuthToken({sub: 'staff', tms: [], rol: 'su'})
const originalSupportChatEnabled = process.env.SUPPORT_CHAT_ENABLED

const subscribeToStaffChannel = (authToken: AuthToken) =>
  subscribe({
    schema,
    document: SUPPORT_SUBSCRIPTION,
    contextValue: {authToken, dataLoader: null, socketId: 'staffSocket'}
  })

const getErrors = (result: Awaited<ReturnType<typeof subscribeToStaffChannel>>) =>
  'errors' in result ? result.errors : undefined

beforeEach(() => {
  process.env.SUPPORT_CHAT_ENABLED = 'true'
})

afterAll(async () => {
  if (originalSupportChatEnabled === undefined) delete process.env.SUPPORT_CHAT_ENABLED
  else process.env.SUPPORT_CHAT_ENABLED = originalSupportChatEnabled
  const {publisher, subscriber} = getPubSub()
  await Promise.all([publisher.quit(), subscriber.quit(), getRedis().quit()])
})

test.each([
  ['a customer', new AuthToken({sub: 'c', tms: []})],
  [
    'an impersonation session',
    new AuthToken({sub: 'c', tms: [], rol: 'impersonate', act: {sub: 's'}})
  ]
])('%s is refused the staff channel', async (_who, authToken) => {
  const errors = getErrors(await subscribeToStaffChannel(authToken))
  expect(errors?.[0]).toMatchObject({
    message: 'Not Parabol Admin',
    extensions: {code: 'FORBIDDEN'}
  })
})

test('a superuser using an access token is refused', async () => {
  const errors = getErrors(
    await subscribeToStaffChannel(
      new AuthToken({sub: 'staff', tms: [], rol: 'su', aud: 'action-pat'})
    )
  )
  expect(errors?.[0]).toMatchObject({message: 'This kind of access token cannot do this'})
})

test('nobody gets the staff channel while chat is off', async () => {
  delete process.env.SUPPORT_CHAT_ENABLED
  const errors = getErrors(await subscribeToStaffChannel(staffToken))
  expect(errors?.[0]).toMatchObject({extensions: {code: 'NOT_IMPLEMENTED'}})
})

test('a superuser hears what is published to the staff channel', async () => {
  const staffSubscription = await subscribeToStaffChannel(staffToken)
  if (!('next' in staffSubscription)) throw new Error(JSON.stringify(staffSubscription.errors))
  await getPubSub().publish('support.staff', {
    rootValue: {supportSubscription: {fieldName: 'AddSupportMessagePayload'}}
  })
  expect((await staffSubscription.next()).value).toEqual({
    data: {supportSubscription: {fieldName: 'AddSupportMessagePayload'}}
  })
  await staffSubscription.return?.()
})
