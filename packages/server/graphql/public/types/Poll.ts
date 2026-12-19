import {getUserId} from '../../../utils/authorization'
import {CipherId} from '../../../utils/CipherId'
import isValid from '../../isValid'
import type {PollResolvers} from '../resolverTypes'

const TOMBSTONE_TEXT = '[deleted]'

const Poll: PollResolvers = {
  closedAt: ({endedAt}) => endedAt,
  closedBy: async ({closedById}, _args, {dataLoader}) => {
    if (!closedById) return null
    return (await dataLoader.get('users').load(closedById)) ?? null
  },
  createdBy: ({createdById}) => createdById,
  createdByUser: ({createdById}, _args, {dataLoader}) => {
    return createdById ? dataLoader.get('users').loadNonNull(createdById) : null
  },
  id: ({id}) => CipherId.toClient(id, 'poll'),
  options: ({id: pollId, deletedAt}, _args, {dataLoader}) => {
    if (deletedAt) return []
    return dataLoader.get('pollOptions').load(pollId)
  },
  team: ({teamId}, _args, {dataLoader}) => {
    return dataLoader.get('teams').loadNonNull(teamId)
  },
  title: ({title, deletedAt}) => (deletedAt ? TOMBSTONE_TEXT : (title ?? '')),
  viewerOptionIds: async ({id: pollId, deletedAt}, _args, {authToken, dataLoader}) => {
    if (deletedAt) return []
    const viewerId = getUserId(authToken)
    const options = await dataLoader.get('pollOptions').load(pollId)
    return options
      .filter(({voteUserIds}) => voteUserIds.includes(viewerId))
      .map(({id}) => CipherId.toClient(id, 'pollOption'))
  },
  voters: async ({id: pollId, deletedAt}, _args, {dataLoader}) => {
    if (deletedAt) return []
    const options = await dataLoader.get('pollOptions').load(pollId)
    const voterIds = [...new Set(options.flatMap(({voteUserIds}) => voteUserIds))].sort()
    return (await dataLoader.get('users').loadMany(voterIds)).filter(isValid)
  }
}

export default Poll
