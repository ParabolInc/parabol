import {getUserId} from '../../../utils/authorization'
import {CipherId} from '../../../utils/CipherId'
import type {GQLContext} from '../../graphql'
import isValid from '../../isValid'
import type {PollOptionResolvers} from '../resolverTypes'
import arePollResultsVisible from './helpers/arePollResultsVisible'

const loadResultsVisibility = async (pollId: number, {authToken, dataLoader}: GQLContext) => {
  const viewerId = getUserId(authToken)
  const [poll, options] = await Promise.all([
    dataLoader.get('polls').loadNonNull(pollId),
    dataLoader.get('pollOptions').load(pollId)
  ])
  const viewerHasVoted = options.some(({voteUserIds}) => voteUserIds.includes(viewerId))
  return {
    areResultsVisible: arePollResultsVisible(poll, viewerHasVoted),
    isAnonymous: poll.isAnonymous
  }
}

const PollOption: PollOptionResolvers = {
  id: ({id}) => CipherId.toClient(id, 'pollOption'),
  poll: ({pollId}, _args, {dataLoader}) => {
    return dataLoader.get('polls').loadNonNull(pollId)
  },
  pollId: ({pollId}) => CipherId.toClient(pollId, 'poll'),
  voteCount: async ({pollId, voteUserIds}, _args, context) => {
    const {areResultsVisible} = await loadResultsVisibility(pollId, context)
    return areResultsVisible ? voteUserIds.length : null
  },
  voters: async ({pollId, voteUserIds}, _args, context) => {
    const {areResultsVisible, isAnonymous} = await loadResultsVisibility(pollId, context)
    if (!areResultsVisible || isAnonymous) return null
    return (await context.dataLoader.get('users').loadMany(voteUserIds)).filter(isValid)
  },
  voteUserIds: () => []
}

export default PollOption
