import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import generateUID from '../../generateUID'
import getKysely from '../../postgres/getKysely'
import publishReal from '../../utils/publish'
import insertAndPublishNotifications from '../insertAndPublishNotifications'

jest.mock('../../utils/publish', () => ({__esModule: true, default: jest.fn()}))
const publish = jest.mocked(publishReal)

const firstUserId = `insertAndPublishFirst|${generateUID()}`
const secondUserId = `insertAndPublishSecond|${generateUID()}`

const promptToJoinOrgRow = (userId: string) => ({
  id: generateUID(),
  type: 'PROMPT_TO_JOIN_ORG' as const,
  userId,
  activeDomain: 'example.com'
})

beforeAll(async () => {
  await getKysely()
    .insertInto('User')
    .values(
      [firstUserId, secondUserId].map((id) => ({
        id,
        email: `${id}@example.com`,
        picture: 'https://example.com/pic.png',
        preferredName: id
      }))
    )
    .execute()
})

afterAll(async () => {
  await getKysely().deleteFrom('User').where('id', 'in', [firstUserId, secondUserId]).execute()
  await getKysely().destroy()
})

test('inserts every row and publishes each to its person without an operationId', async () => {
  const firstRow = promptToJoinOrgRow(firstUserId)
  const secondRow = promptToJoinOrgRow(secondUserId)

  const insertedRows = await insertAndPublishNotifications([firstRow, secondRow], 'socket1')

  expect(insertedRows.map(({id, userId, status}) => ({id, userId, status}))).toEqual([
    {id: firstRow.id, userId: firstUserId, status: 'UNREAD'},
    {id: secondRow.id, userId: secondUserId, status: 'UNREAD'}
  ])
  expect(insertedRows[0]!.createdAt).toBeInstanceOf(Date)
  expect(publish).toHaveBeenCalledTimes(2)
  expect(publish).toHaveBeenNthCalledWith(
    1,
    SubscriptionChannel.NOTIFICATION,
    firstUserId,
    'AddedNotification',
    {addedNotificationId: firstRow.id},
    {mutatorId: 'socket1'}
  )
  expect(publish.mock.calls[1]![4]).not.toHaveProperty('operationId')
})

test('does nothing for an empty list', async () => {
  await expect(insertAndPublishNotifications([])).resolves.toEqual([])
  expect(publish).not.toHaveBeenCalled()
})
