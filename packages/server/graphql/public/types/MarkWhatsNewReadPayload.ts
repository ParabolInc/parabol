import {GraphQLError} from 'graphql'
import getWhatsNewForUser from '../../../whatsNew/getWhatsNewForUser'
import type {MarkWhatsNewReadPayloadResolvers} from '../resolverTypes'

export type MarkWhatsNewReadPayloadSource = {
  userId: string
  entryId: string
}

const MarkWhatsNewReadPayload: MarkWhatsNewReadPayloadResolvers = {
  whatsNewEntry: async ({userId, entryId}, _args, {dataLoader}) => {
    const visibleEntries = await getWhatsNewForUser(userId, dataLoader)
    const visibleEntry = visibleEntries.find(({entry}) => entry.id === entryId)
    if (!visibleEntry) {
      throw new GraphQLError("What's new entry not found", {extensions: {code: 'NOT_FOUND'}})
    }
    return visibleEntry
  },

  user: async ({userId}, _args, {dataLoader}) => {
    return dataLoader.get('users').loadNonNull(userId)
  }
}

export default MarkWhatsNewReadPayload
