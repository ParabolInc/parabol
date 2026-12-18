import ms from 'ms'
import generateUID from '../../generateUID'
import getKysely from '../../postgres/getKysely'
import deliverWhatsNewEntries from '../deliverWhatsNewEntries'

const pg = getKysely()
const testEntryIds: string[] = []

const newEntryId = (label: string) => {
  const entryId = `deliverTest${label}${generateUID()}`
  testEntryIds.push(entryId)
  return entryId
}

afterAll(async () => {
  if (testEntryIds.length > 0) {
    await pg.deleteFrom('WhatsNewEntry').where('id', 'in', testEntryIds).execute()
  }
  await pg.destroy()
})

test('an empty registry delivers nothing and does not throw', async () => {
  await expect(deliverWhatsNewEntries([])).resolves.toBe(0)
})

test('the first deploy that carries an entry starts its clock', async () => {
  const entryIds = [newEntryId('First'), newEntryId('Second')]
  const before = Date.now()
  expect(await deliverWhatsNewEntries(entryIds)).toBe(2)
  const rows = await pg
    .selectFrom('WhatsNewEntry')
    .selectAll()
    .where('id', 'in', entryIds)
    .execute()
  expect(rows).toHaveLength(2)
  rows.forEach(({deliveredAt}) =>
    expect(Math.abs(deliveredAt.getTime() - before)).toBeLessThan(ms('1m'))
  )
})

test('a later deploy, or a rollback and re-upgrade, keeps the first delivery date', async () => {
  const deliveredEntryId = newEntryId('Delivered')
  const newcomerEntryId = newEntryId('Newcomer')
  const tenDaysAgo = new Date(Date.now() - ms('10d'))
  await pg
    .insertInto('WhatsNewEntry')
    .values({id: deliveredEntryId, deliveredAt: tenDaysAgo})
    .execute()
  expect(await deliverWhatsNewEntries([deliveredEntryId, newcomerEntryId])).toBe(1)
  const {deliveredAt} = await pg
    .selectFrom('WhatsNewEntry')
    .select('deliveredAt')
    .where('id', '=', deliveredEntryId)
    .executeTakeFirstOrThrow()
  expect(deliveredAt).toEqual(tenDaysAgo)
})
