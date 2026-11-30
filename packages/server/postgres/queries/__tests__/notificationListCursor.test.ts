import {type SqlBool, sql} from 'kysely'
import generateUID from '../../../generateUID'
import getKysely from '../../getKysely'
import {
  decodeNotificationListCursor,
  encodeNotificationListCursor,
  notificationCursorCreatedAt
} from '../notificationListCursor'
import {encodePageSearchCursor} from '../pageSearchCursor'

const pg = getKysely()
const userIds: string[] = []

afterAll(async () => {
  if (userIds.length > 0) await pg.deleteFrom('User').where('id', 'in', userIds).execute()
  await pg.destroy()
})

describe('notification list cursor', () => {
  it.each([
    ['2026-11-29T12:00:00.123456Z', 'q1B2c3'],
    ['2016-06-01T00:00:00.000000Z', 'a'.repeat(100)],
    ['2024-02-29T23:59:59.999999Z', 'leap-day']
  ])('round-trips %s', (createdAt, id) =>
    expect(decodeNotificationListCursor(encodeNotificationListCursor(createdAt, id))).toEqual({
      createdAt,
      id
    })
  )

  it.each([
    ['text', 'not a cursor'],
    ["the bell's date cursor", '2026-11-29T12:00:00.123Z'],
    [
      'a millisecond timestamp',
      btoa(JSON.stringify({createdAt: '2026-11-29T12:00:00.123Z', id: 'a'}))
    ],
    [
      'a timestamp with an offset',
      btoa(JSON.stringify({createdAt: '2026-11-29T12:00:00.123456+01:00', id: 'a'}))
    ],
    [
      'a date that does not exist',
      btoa(JSON.stringify({createdAt: '2026-02-30T00:00:00.000000Z', id: 'a'}))
    ],
    [
      'a leap day in a year without one',
      btoa(JSON.stringify({createdAt: '2026-02-29T00:00:00.000000Z', id: 'a'}))
    ],
    [
      'an hour that does not exist',
      btoa(JSON.stringify({createdAt: '2026-11-29T24:00:00.000000Z', id: 'a'}))
    ],
    [
      'a year Postgres has no timestamp for',
      btoa(JSON.stringify({createdAt: '0000-06-01T00:00:00.000000Z', id: 'a'}))
    ],
    ['a missing id', btoa(JSON.stringify({createdAt: '2026-11-29T12:00:00.123456Z'}))],
    ['an empty id', btoa(JSON.stringify({createdAt: '2026-11-29T12:00:00.123456Z', id: ''}))],
    ['a numeric id', btoa(JSON.stringify({createdAt: '2026-11-29T12:00:00.123456Z', id: 5}))],
    [
      'an id over 100 characters',
      btoa(JSON.stringify({createdAt: '2026-11-29T12:00:00.123456Z', id: 'a'.repeat(101)}))
    ],
    [
      'an id with a null character',
      btoa(JSON.stringify({createdAt: '2026-11-29T12:00:00.123456Z', id: 'a\u0000b'}))
    ],
    ['null', btoa('null')],
    ['a page search cursor', encodePageSearchCursor('fused', 20)]
  ])('rejects %s', (_label, cursor) => expect(decodeNotificationListCursor(cursor)).toBeNull())
})

describe('notification list cursor against the database', () => {
  const insertViewer = async () => {
    const id = `cursor-${generateUID()}`
    await pg
      .insertInto('User')
      .values({
        id,
        email: `${id}@example.com`,
        picture: 'https://example.com/pic.png',
        preferredName: 'Cursor Viewer'
      })
      .execute()
    userIds.push(id)
    return id
  }

  const insertNotifications = (userId: string, rows: {id: string; createdAt: string}[]) =>
    pg
      .insertInto('Notification')
      .values(rows.map((row) => ({...row, userId, type: 'KICKED_OUT' as const})))
      .execute()

  const readPage = (userId: string, first: number, after: string | null) => {
    const afterRow = after ? decodeNotificationListCursor(after) : null
    const query = pg
      .selectFrom('Notification')
      .select(['id', notificationCursorCreatedAt.as('cursorCreatedAt')])
      .where('userId', '=', userId)
      .orderBy('createdAt', 'desc')
      .orderBy(sql`"id" COLLATE "C"`, 'desc')
      .limit(first)
    return afterRow
      ? query
          .where(
            sql<SqlBool>`("createdAt", "id" COLLATE "C") < (${afterRow.createdAt}::timestamptz, ${afterRow.id})`
          )
          .execute()
      : query.execute()
  }

  const readEveryPage = async (userId: string, first: number) => {
    const ids: string[] = []
    let after: string | null = null
    for (let pageCount = 0; pageCount < 20; pageCount++) {
      const rows = await readPage(userId, first, after)
      ids.push(...rows.map((row) => row.id))
      const lastRow = rows.at(-1)
      if (!lastRow) break
      after = encodeNotificationListCursor(lastRow.cursorCreatedAt, lastRow.id)
    }
    return ids
  }

  it('keeps the microseconds of a notification', async () => {
    const viewerId = await insertViewer()
    const id = `exact-${generateUID()}`
    await insertNotifications(viewerId, [{id, createdAt: '2026-11-29T12:00:00.123456Z'}])

    const [row] = await readPage(viewerId, 1, null)

    expect(row!.cursorCreatedAt).toBe('2026-11-29T12:00:00.123456Z')
  })

  it('spells the time in UTC whatever the session time zone is', async () => {
    const viewerId = await insertViewer()
    const id = `zone-${generateUID()}`
    await insertNotifications(viewerId, [{id, createdAt: '2026-11-29T12:00:00.000007Z'}])

    const row = await pg.transaction().execute(async (trx) => {
      await sql`SET LOCAL TIME ZONE 'Pacific/Auckland'`.execute(trx)
      return trx
        .selectFrom('Notification')
        .select(notificationCursorCreatedAt.as('cursorCreatedAt'))
        .where('id', '=', id)
        .executeTakeFirstOrThrow()
    })

    expect(row.cursorCreatedAt).toBe('2026-11-29T12:00:00.000007Z')
  })

  it.each([1, 2])(
    'pages through rows inside one millisecond without skipping or repeating any, %p at a time',
    async (first) => {
      const viewerId = await insertViewer()
      const suffix = generateUID()
      const rowsNewestFirst = [
        {id: `d-${suffix}`, createdAt: '2026-11-29T12:00:00.124000Z'},
        {id: `a-${suffix}`, createdAt: '2026-11-29T12:00:00.123789Z'},
        {id: `z-${suffix}`, createdAt: '2026-11-29T12:00:00.123456Z'},
        {id: `m-${suffix}`, createdAt: '2026-11-29T12:00:00.123123Z'},
        {id: `b-${suffix}`, createdAt: '2026-11-29T12:00:00.122999Z'}
      ]
      await insertNotifications(viewerId, rowsNewestFirst)

      expect(await readEveryPage(viewerId, first)).toEqual(rowsNewestFirst.map((row) => row.id))
    }
  )

  it.each([1, 2, 3])(
    'orders ids that differ only in case by byte order, as JavaScript does, %p at a time',
    async (first) => {
      const viewerId = await insertViewer()
      const suffix = generateUID().toLowerCase()
      const ids = ['ab', 'aB', 'Ab', 'AB', 'B', 'a'].map((letters) => `${suffix}-${letters}`)
      await insertNotifications(
        viewerId,
        ids.map((id) => ({id, createdAt: '2026-11-29T12:00:00.123456Z'}))
      )

      expect(await readEveryPage(viewerId, first)).toEqual(
        [...ids].sort((id, otherId) => (id < otherId ? 1 : -1))
      )
    }
  )
})
