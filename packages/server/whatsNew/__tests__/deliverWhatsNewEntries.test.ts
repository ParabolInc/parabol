import ms from 'ms'
import getKysely from '../../postgres/getKysely'
import deliverWhatsNewEntries from '../deliverWhatsNewEntries'

const testEntryIds = ['deliverTestFirst', 'deliverTestSecond', 'deliverTestThird']
const pg = getKysely()

const deleteTestEntries = () =>
  pg.deleteFrom('WhatsNewEntry').where('id', 'in', testEntryIds).execute()

beforeAll(deleteTestEntries)

afterAll(async () => {
  await deleteTestEntries()
  await pg.destroy()
})

test('an empty registry delivers nothing and does not throw', async () => {
  await expect(deliverWhatsNewEntries([])).resolves.toBe(0)
})

test('the first deploy that carries an entry starts its clock', async () => {
  const before = Date.now()
  expect(await deliverWhatsNewEntries(['deliverTestFirst', 'deliverTestSecond'])).toBe(2)
  const rows = await pg
    .selectFrom('WhatsNewEntry')
    .selectAll()
    .where('id', 'in', ['deliverTestFirst', 'deliverTestSecond'])
    .execute()
  expect(rows).toHaveLength(2)
  rows.forEach(({deliveredAt}) =>
    expect(Math.abs(deliveredAt.getTime() - before)).toBeLessThan(ms('1m'))
  )
})

test('a later deploy, or a rollback and re-upgrade, keeps the first delivery date', async () => {
  const tenDaysAgo = new Date(Date.now() - ms('10d'))
  await pg
    .updateTable('WhatsNewEntry')
    .set({deliveredAt: tenDaysAgo})
    .where('id', '=', 'deliverTestFirst')
    .execute()
  expect(await deliverWhatsNewEntries(['deliverTestFirst', 'deliverTestThird'])).toBe(1)
  const {deliveredAt} = await pg
    .selectFrom('WhatsNewEntry')
    .select('deliveredAt')
    .where('id', '=', 'deliverTestFirst')
    .executeTakeFirstOrThrow()
  expect(deliveredAt).toEqual(tenDaysAgo)
})
