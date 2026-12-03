import getKysely from '../postgres/getKysely'

const deliverWhatsNewEntries = async (entryIds: string[]) => {
  if (entryIds.length === 0) return 0
  const deliveredEntries = await getKysely()
    .insertInto('WhatsNewEntry')
    .values(entryIds.map((id) => ({id})))
    .onConflict((oc) => oc.column('id').doNothing())
    .returning('id')
    .execute()
  return deliveredEntries.length
}

export default deliverWhatsNewEntries
