import {GraphQLError} from 'graphql'
import WhatsNewEntryId from 'parabol-client/shared/gqlIds/WhatsNewEntryId'
import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import getKysely from '../../../postgres/getKysely'
import {getUserId} from '../../../utils/authorization'
import publish from '../../../utils/publish'
import getWhatsNewForUser from '../../../whatsNew/getWhatsNewForUser'
import type {MutationResolvers} from '../resolverTypes'

const markWhatsNewRead: MutationResolvers['markWhatsNewRead'] = async (
  _source,
  {entryId},
  {authToken, dataLoader, socketId: mutatorId}
) => {
  const viewerId = getUserId(authToken)
  const slug = WhatsNewEntryId.split(entryId)
  if (
    !slug ||
    !(await getWhatsNewForUser(viewerId, dataLoader)).some(({entry}) => entry.id === slug)
  ) {
    throw new GraphQLError("What's new entry not found", {extensions: {code: 'NOT_FOUND'}})
  }

  await getKysely()
    .insertInto('WhatsNewRead')
    .values({userId: viewerId, entryId: slug})
    .onConflict((oc) => oc.columns(['userId', 'entryId']).doNothing())
    .execute()
  dataLoader.get('whatsNewReadsByUserId').clear(viewerId)

  const data = {userId: viewerId, entryId: slug}
  publish(SubscriptionChannel.NOTIFICATION, viewerId, 'MarkWhatsNewReadPayload', data, {
    mutatorId,
    operationId: dataLoader.share()
  })
  return data
}

export default markWhatsNewRead
