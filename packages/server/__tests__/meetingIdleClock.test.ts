import {sql} from 'kysely'
import ms from 'ms'
import getKysely from '../postgres/getKysely'
import {down, up} from '../postgres/migrations/2026-12-18T22:00:00.000Z_meetingIdleClock'

const TEST_SCHEMA = 'meetingIdleClockTest'
const daysAgo = (days: number) => new Date(Date.now() - days * ms('1d'))

describe('meetingIdleClock', () => {
  const pg = getKysely(TEST_SCHEMA)
  const idleUpdatedAt = daysAgo(70)
  const recentUpdatedAt = daysAgo(2)
  const endedUpdatedAt = daysAgo(100)

  const seedMeeting = async (
    id: string,
    values: {updatedAt?: Date; endedAt?: Date; lastActivityAt?: Date} = {}
  ) => {
    await pg
      .insertInto('NewMeeting')
      .values({
        id,
        teamId: 'team',
        facilitatorStageId: 'stage',
        meetingCount: 0,
        meetingNumber: 1,
        meetingType: 'retrospective',
        name: 'Retro #1',
        phases: '[]',
        ...values
      })
      .execute()
  }

  const getMeeting = (id: string) =>
    pg
      .selectFrom('NewMeeting')
      .select(['updatedAt', 'lastActivityAt', 'autoEndsAt'])
      .where('id', '=', id)
      .executeTakeFirstOrThrow()

  beforeAll(async () => {
    await pg.schema.dropSchema(TEST_SCHEMA).ifExists().cascade().execute()
    await pg.schema.createSchema(TEST_SCHEMA).execute()
    await sql`CREATE TABLE "NewMeeting" (LIKE "public"."NewMeeting" INCLUDING ALL)`.execute(pg)
    await sql`CREATE TRIGGER "update_NewMeeting_updatedAt" BEFORE UPDATE ON "NewMeeting" FOR EACH ROW EXECUTE FUNCTION "public"."set_updatedAt"()`.execute(
      pg
    )
    await down(pg)
    await seedMeeting('openIdle', {updatedAt: idleUpdatedAt})
    await seedMeeting('openRecent', {updatedAt: recentUpdatedAt})
    await seedMeeting('ended', {updatedAt: endedUpdatedAt, endedAt: daysAgo(99)})
    await up(pg)
  })

  afterAll(async () => {
    await pg.schema.dropSchema(TEST_SCHEMA).cascade().execute()
    await pg.destroy()
  })

  test('the migration leaves autoEndsAt null for every meeting', async () => {
    // the whole rollout rests on this: a marked meeting is one the sweep marked,
    // never one the migration guessed at
    const rows = await pg
      .selectFrom('NewMeeting')
      .select('autoEndsAt')
      .where('id', 'in', ['openIdle', 'openRecent', 'ended'])
      .execute()
    expect(rows).toHaveLength(3)
    expect(rows.every((row) => row.autoEndsAt === null)).toBe(true)
  })

  test('open meetings are backfilled from updatedAt', async () => {
    expect((await getMeeting('openIdle')).lastActivityAt).toEqual(idleUpdatedAt)
    expect((await getMeeting('openRecent')).lastActivityAt).toEqual(recentUpdatedAt)
  })

  test('ended meetings are not rewritten by the backfill', async () => {
    expect((await getMeeting('ended')).updatedAt).toEqual(endedUpdatedAt)
  })

  test('the sweep reads open meetings through a partial index on the clock', async () => {
    const {rows} = await sql<{indexdef: string}>`
      SELECT indexdef FROM pg_indexes
      WHERE schemaname = ${TEST_SCHEMA} AND indexname = 'idx_NewMeeting_idleClock_open'
    `.execute(pg)
    expect(rows).toHaveLength(1)
    expect(rows[0]!.indexdef).toContain('("lastActivityAt", "autoEndsAt")')
    expect(rows[0]!.indexdef).toContain('WHERE ("endedAt" IS NULL)')
  })

  test('a new meeting starts its clock when it is created', async () => {
    await seedMeeting('created')
    const {lastActivityAt, updatedAt} = await getMeeting('created')
    expect(lastActivityAt).toEqual(updatedAt)
  })

  test('autoEndsAt is null until a meeting is marked', async () => {
    await seedMeeting('unmarked', {lastActivityAt: daysAgo(70)})
    expect((await getMeeting('unmarked')).autoEndsAt).toBeNull()
  })

  test('lastActivityAt is not moved by an unrelated row write', async () => {
    const lastActivityAt = daysAgo(70)
    const updatedAt = daysAgo(70)
    await seedMeeting('unrelatedWrite', {lastActivityAt, updatedAt})
    await pg
      .updateTable('NewMeeting')
      .set({sentimentScore: 42})
      .where('id', '=', 'unrelatedWrite')
      .execute()
    const after = await getMeeting('unrelatedWrite')
    expect(after.updatedAt.getTime()).toBeGreaterThan(updatedAt.getTime())
    expect(after.lastActivityAt).toEqual(lastActivityAt)
  })

  test('running the migration again leaves the backfilled clock alone', async () => {
    // the first backfill bumped updatedAt, so backfilling again would restart every clock
    expect((await getMeeting('openIdle')).updatedAt.getTime()).toBeGreaterThan(
      idleUpdatedAt.getTime()
    )
    await up(pg)
    expect((await getMeeting('openIdle')).lastActivityAt).toEqual(idleUpdatedAt)
    expect((await getMeeting('openRecent')).lastActivityAt).toEqual(recentUpdatedAt)
  })

  test('rolling back removes the clock and its index', async () => {
    const getClockSchema = async () => {
      const columns = await sql<{column_name: string}>`
        SELECT column_name FROM information_schema.columns
        WHERE table_schema = ${TEST_SCHEMA} AND table_name = 'NewMeeting'
          AND column_name IN ('lastActivityAt', 'autoEndsAt')
      `.execute(pg)
      const indexes = await sql`
        SELECT 1 FROM pg_indexes
        WHERE schemaname = ${TEST_SCHEMA} AND indexname = 'idx_NewMeeting_idleClock_open'
      `.execute(pg)
      return {columnCount: columns.rows.length, indexCount: indexes.rows.length}
    }
    expect(await getClockSchema()).toEqual({columnCount: 2, indexCount: 1})
    await down(pg)
    expect(await getClockSchema()).toEqual({columnCount: 0, indexCount: 0})
  })
})
