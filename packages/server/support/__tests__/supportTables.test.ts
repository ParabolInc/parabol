import {sql} from 'kysely'
import {getNewDataLoader} from '../../dataloader/getNewDataLoader'
import generateUID from '../../generateUID'
import getKysely from '../../postgres/getKysely'

const pg = getKysely()
const orgIds: string[] = []
const userIds: string[] = []
const loaders: ReturnType<typeof getNewDataLoader>[] = []

const emptyDoc = {type: 'doc', content: [{type: 'paragraph'}]}

const getLoader = () => {
  const loader = getNewDataLoader('supportTables.test')
  loaders.push(loader)
  return loader
}

const insertUser = async (label: string) => {
  const id = `support${label}|${generateUID()}`
  await pg
    .insertInto('User')
    .values({
      id,
      email: `${id}@example.com`,
      picture: 'https://example.com/pic.png',
      preferredName: id
    })
    .execute()
  userIds.push(id)
  return id
}

type Participants = {orgId: string; starterId: string; otherId: string; staffId: string}

const insertThread = async ({orgId, starterId, otherId, staffId}: Participants) => {
  const {id: threadId} = await pg
    .insertInto('SupportThread')
    .values({
      orgId,
      subject: 'Where did my retro go?',
      status: 'resolved',
      startedBy: starterId,
      resolvedBy: starterId,
      resolvedAt: new Date()
    })
    .returning('id')
    .executeTakeFirstOrThrow()
  const members = [
    {userId: starterId, isStaff: false},
    {userId: otherId, isStaff: false},
    {userId: staffId, isStaff: true}
  ]
  for (const member of members) {
    await pg
      .insertInto('SupportThreadMember')
      .values({threadId, ...member})
      .execute()
  }
  const messages = [
    {createdBy: starterId, isInternal: false, plaintextContent: 'I lost my retro'},
    {createdBy: staffId, isInternal: false, plaintextContent: 'Let me take a look'},
    {createdBy: staffId, isInternal: true, plaintextContent: 'Restored from backup'}
  ]
  for (const message of messages) {
    await pg
      .insertInto('SupportMessage')
      .values({threadId, content: emptyDoc, ...message})
      .execute()
  }
  return threadId
}

const seedThread = async () => {
  const orgId = `supportOrg|${generateUID()}`
  await pg.insertInto('Organization').values({id: orgId, name: 'Support Org'}).execute()
  orgIds.push(orgId)
  const participants = {
    orgId,
    starterId: await insertUser('Starter'),
    otherId: await insertUser('Other'),
    staffId: await insertUser('Staff')
  }
  const threadId = await insertThread(participants)
  return {...participants, threadId}
}

const countRows = async (threadId: number) => {
  const [threads, members, messages] = await Promise.all([
    pg.selectFrom('SupportThread').select('id').where('id', '=', threadId).execute(),
    pg
      .selectFrom('SupportThreadMember')
      .select('userId')
      .where('threadId', '=', threadId)
      .execute(),
    pg.selectFrom('SupportMessage').select('id').where('threadId', '=', threadId).execute()
  ])
  return {threads: threads.length, members: members.length, messages: messages.length}
}

afterEach(() => {
  loaders.splice(0).forEach((loader) => {
    loader.dispose()
  })
})

afterAll(async () => {
  if (orgIds.length) await pg.deleteFrom('Organization').where('id', 'in', orgIds).execute()
  if (userIds.length) await pg.deleteFrom('User').where('id', 'in', userIds).execute()
  await pg.destroy()
})

test('deleting a person keeps their thread and messages and drops only their membership', async () => {
  const {threadId, starterId, otherId, staffId} = await seedThread()
  await pg.deleteFrom('User').where('id', '=', starterId).execute()
  expect(
    await pg
      .selectFrom('SupportThread')
      .select(['startedBy', 'resolvedBy'])
      .where('id', '=', threadId)
      .executeTakeFirstOrThrow()
  ).toEqual({startedBy: null, resolvedBy: null})
  expect(
    await pg
      .selectFrom('SupportMessage')
      .select('createdBy')
      .where('threadId', '=', threadId)
      .orderBy('id')
      .execute()
  ).toEqual([{createdBy: null}, {createdBy: staffId}, {createdBy: staffId}])
  expect(
    (
      await pg
        .selectFrom('SupportThreadMember')
        .select('userId')
        .where('threadId', '=', threadId)
        .execute()
    )
      .map(({userId}) => userId)
      .sort()
  ).toEqual([otherId, staffId].sort())
})

test('the indexes the inbox, the viewer’s list and the message list rely on exist', async () => {
  const {rows} = await sql<{
    indexname: string
  }>`SELECT indexname FROM pg_indexes WHERE tablename IN ('SupportThread', 'SupportThreadMember', 'SupportMessage')`.execute(
    pg
  )
  expect(rows.map(({indexname}) => indexname)).toEqual(
    expect.arrayContaining([
      'idx_SupportThread_status_lastMessageAt',
      'idx_SupportThreadMember_userId',
      'idx_SupportMessage_threadId_createdAt'
    ])
  )
})

test('deleting an organization deletes its threads, members and messages', async () => {
  const {threadId, orgId} = await seedThread()
  expect(await countRows(threadId)).toEqual({threads: 1, members: 3, messages: 3})
  await pg.deleteFrom('Organization').where('id', '=', orgId).execute()
  expect(await countRows(threadId)).toEqual({threads: 0, members: 0, messages: 0})
})

test('an email Message-Id is stored once, and app messages leave it empty', async () => {
  const {threadId, starterId} = await seedThread()
  const emailMessageId = `<${generateUID()}@example.com>`
  const insertEmailMessage = () =>
    pg
      .insertInto('SupportMessage')
      .values({
        threadId,
        createdBy: starterId,
        content: emptyDoc,
        plaintextContent: 'Sent by email',
        source: 'email',
        emailMessageId
      })
      .execute()
  await insertEmailMessage()
  await expect(insertEmailMessage()).rejects.toThrow(/duplicate key/)

  const insertAppMessage = () =>
    pg
      .insertInto('SupportMessage')
      .values({threadId, createdBy: starterId, content: emptyDoc, plaintextContent: 'Sent in app'})
      .returning('emailMessageId')
      .executeTakeFirstOrThrow()
  expect(await insertAppMessage()).toEqual({emailMessageId: null})
  expect(await insertAppMessage()).toEqual({emailMessageId: null})
})

test('a person’s threads list newest message first', async () => {
  const seed = await seedThread()
  const {threadId: olderThreadId, starterId} = seed
  const newerThreadId = await insertThread(seed)
  await pg
    .updateTable('SupportThread')
    .set({lastMessageAt: new Date(Date.now() - 60 * 60 * 1000)})
    .where('id', '=', olderThreadId)
    .execute()
  const loader = getLoader()
  expect((await loader.get('supportThreadsByUserId').load(starterId)).map(({id}) => id)).toEqual([
    newerThreadId,
    olderThreadId
  ])
})

test('the public message list leaves internal notes out and the full list keeps them, both oldest first', async () => {
  const {threadId, starterId, otherId, staffId} = await seedThread()
  const loader = getLoader()
  expect(
    (await loader.get('publicSupportMessagesByThreadId').load(threadId)).map(
      ({isInternal}) => isInternal
    )
  ).toEqual([false, false])
  expect(
    (await loader.get('supportMessagesByThreadId').load(threadId)).map(({isInternal}) => isInternal)
  ).toEqual([false, false, true])
  expect(
    (await loader.get('supportThreadMembersByThreadId').load(threadId)).map(({userId}) => userId)
  ).toEqual([starterId, otherId, staffId])
})
