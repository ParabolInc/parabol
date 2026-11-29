import ms from 'ms'
import type {DataLoaderWorker} from '../graphql/graphql'
import isValid from '../graphql/isValid'
import isFeatureOnForUser from './isFeatureOnForUser'
import type {WhatsNewEntryDefinition} from './WhatsNewEntryDefinition'
import whatsNewEntries from './whatsNewEntries'

export interface UserWhatsNewEntry {
  entry: WhatsNewEntryDefinition
  deliveredAt: Date
  expiresAt: Date
  readAt: Date | null
}

const getWhatsNewForUser = async (
  userId: string,
  dataLoader: DataLoaderWorker
): Promise<UserWhatsNewEntry[]> => {
  if (whatsNewEntries.length === 0) return []
  const [deliveries, reads] = await Promise.all([
    dataLoader.get('whatsNewDeliveries').loadMany(whatsNewEntries.map(({id}) => id)),
    dataLoader.get('whatsNewReadsByUserId').load(userId)
  ])
  const deliveredAtByEntryId = new Map(
    deliveries.filter(isValid).map(({id, deliveredAt}) => [id, deliveredAt])
  )
  const readAtByEntryId = new Map(reads.map(({entryId, readAt}) => [entryId, readAt]))
  const now = Date.now()
  const unarchivedEntries = whatsNewEntries.flatMap((entry, registryIndex) => {
    const deliveredAt = deliveredAtByEntryId.get(entry.id)
    if (!deliveredAt) return []
    const expiresAt = new Date(deliveredAt.getTime() + ms(`${entry.expiresInDays}d`))
    const readAt = readAtByEntryId.get(entry.id) ?? null
    if (!readAt && now >= expiresAt.getTime()) return []
    return [{entry, deliveredAt, expiresAt, readAt, registryIndex}]
  })
  const needsMetByEntry = await Promise.all(
    unarchivedEntries.map(({entry}) =>
      entry.needs ? isFeatureOnForUser(userId, entry.needs, dataLoader) : true
    )
  )
  return unarchivedEntries
    .filter((_, index) => needsMetByEntry[index])
    .sort(
      (a, b) =>
        b.deliveredAt.getTime() - a.deliveredAt.getTime() || b.registryIndex - a.registryIndex
    )
    .map(({entry, deliveredAt, expiresAt, readAt}) => ({entry, deliveredAt, expiresAt, readAt}))
}

export default getWhatsNewForUser
