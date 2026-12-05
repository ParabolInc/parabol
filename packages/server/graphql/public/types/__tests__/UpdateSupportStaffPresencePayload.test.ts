import {execute, parse} from 'graphql'
import AuthToken from '../../../../database/types/AuthToken'
import {getNewDataLoader} from '../../../../dataloader/getNewDataLoader'
import getKysely from '../../../../postgres/getKysely'
import buildSupportTestSchema from '../../../../support/__tests__/buildSupportTestSchema'
import {
  cleanUpSupportSeeds,
  insertSupportOrg,
  insertSupportUser,
  seedSupportThread
} from '../../../../support/__tests__/supportSeed'
import {getUserSocketCount} from '../../../../utils/getUserSocketCount'
import SupportThread from '../SupportThread'
import UpdateSupportStaffPresencePayload, {
  type UpdateSupportStaffPresencePayloadSource
} from '../UpdateSupportStaffPresencePayload'

jest.mock('../../../../utils/getUserSocketCount', () => ({getUserSocketCount: jest.fn()}))

const pg = getKysely()
const originalSupportChatEnabled = process.env.SUPPORT_CHAT_ENABLED
const schema = buildSupportTestSchema({UpdateSupportStaffPresencePayload, SupportThread})
const PRESENCE_EVENT = parse(`subscription {
  notificationSubscription {
    fieldName
    UpdateSupportStaffPresencePayload { thread { isStaffOnline } }
  }
}`)

let customerId: string
let threadId: number

const resolvePresenceEvent = async (
  payload: Omit<UpdateSupportStaffPresencePayloadSource, 'threadId'>
) => {
  const dataLoader = getNewDataLoader('UpdateSupportStaffPresencePayload.test')
  try {
    return await execute({
      schema,
      document: PRESENCE_EVENT,
      rootValue: {
        notificationSubscription: {
          fieldName: 'UpdateSupportStaffPresencePayload',
          UpdateSupportStaffPresencePayload: {threadId, ...payload}
        }
      },
      contextValue: {authToken: new AuthToken({sub: customerId, tms: []}), dataLoader}
    })
  } finally {
    dataLoader.dispose()
  }
}

const presenceResult = (isStaffOnline: boolean) => ({
  data: {
    notificationSubscription: {
      fieldName: 'UpdateSupportStaffPresencePayload',
      UpdateSupportStaffPresencePayload: {thread: {isStaffOnline}}
    }
  }
})

beforeAll(async () => {
  process.env.SUPPORT_CHAT_ENABLED = 'true'
  jest.mocked(getUserSocketCount).mockResolvedValue(0)
  customerId = await insertSupportUser('PresenceEventCustomer')
  const staffId = await insertSupportUser('PresenceEventStaff')
  await pg.updateTable('User').set({rol: 'su'}).where('id', '=', staffId).execute()
  const orgId = await insertSupportOrg([{userId: customerId}])
  ;({threadId} = await seedSupportThread({orgId, customerId, staffId}))
})

afterAll(async () => {
  if (originalSupportChatEnabled === undefined) delete process.env.SUPPORT_CHAT_ENABLED
  else process.env.SUPPORT_CHAT_ENABLED = originalSupportChatEnabled
  await cleanUpSupportSeeds()
  await pg.destroy()
})

test("a first socket's event says online before that socket is counted", async () => {
  expect(await resolvePresenceEvent({isStaffOnline: true})).toEqual(presenceResult(true))
})

test("a closed socket's event counts sockets", async () => {
  expect(await resolvePresenceEvent({})).toEqual(presenceResult(false))
  jest.mocked(getUserSocketCount).mockResolvedValueOnce(1)
  expect(await resolvePresenceEvent({})).toEqual(presenceResult(true))
})
