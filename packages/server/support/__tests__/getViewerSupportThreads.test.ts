import {getNewDataLoader} from '../../dataloader/getNewDataLoader'
import getKysely from '../../postgres/getKysely'
import getViewerSupportThreads from '../getViewerSupportThreads'
import {
  cleanUpSupportSeeds,
  insertSupportOrg,
  insertSupportUser,
  seedSupportThread
} from './supportSeed'

const pg = getKysely()

const setLastMessageAt = (threadId: number, lastMessageAt: Date) =>
  pg.updateTable('SupportThread').set({lastMessageAt}).where('id', '=', threadId).execute()

const readViewerThreadIds = async (viewerId: string) => {
  const dataLoader = getNewDataLoader('getViewerSupportThreads.test')
  try {
    const viewerThreads = await getViewerSupportThreads(viewerId, dataLoader)
    return viewerThreads.map(({thread, member}) => ({
      threadId: thread.id,
      memberUserId: member.userId,
      isStaff: member.isStaff
    }))
  } finally {
    dataLoader.dispose()
  }
}

afterAll(async () => {
  await cleanUpSupportSeeds()
  await pg.destroy()
})

test("a customer's threads, newest message first", async () => {
  const [customerId, staffId] = await Promise.all([
    insertSupportUser('Customer'),
    insertSupportUser('Staff')
  ])
  const orgId = await insertSupportOrg([{userId: customerId}])
  const olderThread = await seedSupportThread({orgId, customerId, staffId})
  const newerThread = await seedSupportThread({orgId, customerId, staffId})
  await setLastMessageAt(olderThread.threadId, new Date('2026-12-08T10:00:00.000Z'))
  await setLastMessageAt(newerThread.threadId, new Date('2026-12-08T11:00:00.000Z'))

  expect(await readViewerThreadIds(customerId)).toEqual([
    {threadId: newerThread.threadId, memberUserId: customerId, isStaff: false},
    {threadId: olderThread.threadId, memberUserId: customerId, isStaff: false}
  ])
})

test('a thread the viewer only staffs is left out', async () => {
  const [staffingCustomerId, otherCustomerId, otherStaffId] = await Promise.all([
    insertSupportUser('StaffingCustomer'),
    insertSupportUser('OtherCustomer'),
    insertSupportUser('OtherStaff')
  ])
  const ownOrgId = await insertSupportOrg([{userId: staffingCustomerId}])
  const otherOrgId = await insertSupportOrg([{userId: otherCustomerId}])
  const ownThread = await seedSupportThread({
    orgId: ownOrgId,
    customerId: staffingCustomerId,
    staffId: otherStaffId
  })
  await seedSupportThread({
    orgId: otherOrgId,
    customerId: otherCustomerId,
    staffId: staffingCustomerId
  })

  expect(await readViewerThreadIds(staffingCustomerId)).toEqual([
    {threadId: ownThread.threadId, memberUserId: staffingCustomerId, isStaff: false}
  ])
})

test('a thread from an org the viewer left is left out', async () => {
  const [customerId, staffId] = await Promise.all([
    insertSupportUser('Customer'),
    insertSupportUser('Staff')
  ])
  const currentOrgId = await insertSupportOrg([{userId: customerId}])
  const leftOrgId = await insertSupportOrg([{userId: customerId, removedAt: new Date()}])
  const currentOrgThread = await seedSupportThread({orgId: currentOrgId, customerId, staffId})
  await seedSupportThread({orgId: leftOrgId, customerId, staffId})

  expect(await readViewerThreadIds(customerId)).toEqual([
    {threadId: currentOrgThread.threadId, memberUserId: customerId, isStaff: false}
  ])
})
