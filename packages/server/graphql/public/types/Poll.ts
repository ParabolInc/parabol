import {getUserId} from '../../../utils/authorization'
import {CipherId} from '../../../utils/CipherId'
import isValid from '../../isValid'
import type {PollResolvers} from '../resolverTypes'

const Poll: PollResolvers = {
  closedAt: ({endedAt}) => endedAt,
  closedBy: async ({closedById}, _args, {dataLoader}) => {
    if (!closedById) return null
    return (await dataLoader.get('users').load(closedById)) ?? null
  },
  createdBy: ({createdById}) => createdById,
  createdByUser: ({createdById}, _args, {dataLoader}) => {
    return dataLoader.get('users').loadNonNull(createdById)
  },
  id: ({id}) => CipherId.toClient(id, 'poll'),
  options: ({id: pollId}, _args, {dataLoader}) => {
    return dataLoader.get('pollOptions').load(pollId)
  },
  team: ({teamId}, _args, {dataLoader}) => {
    return dataLoader.get('teams').loadNonNull(teamId)
  },
  viewerOptionIds: async ({id: pollId}, _args, {authToken, dataLoader}) => {
    const viewerId = getUserId(authToken)
    const options = await dataLoader.get('pollOptions').load(pollId)
    return options
      .filter(({voteUserIds}) => voteUserIds.includes(viewerId))
      .map(({id}) => CipherId.toClient(id, 'pollOption'))
  },
  voters: async ({id: pollId}, _args, {dataLoader}) => {
    const options = await dataLoader.get('pollOptions').load(pollId)
    const voterIds = [...new Set(options.flatMap(({voteUserIds}) => voteUserIds))].sort()
    return (await dataLoader.get('users').loadMany(voterIds)).filter(isValid)
  }
}

export default Poll
