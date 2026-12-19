import {GraphQLError} from 'graphql'
import {CipherId} from '../../../utils/CipherId'
import type {DataLoaderWorker} from '../../graphql'

export const loadPollFromClientId = async (pollClientId: string, dataLoader: DataLoaderWorker) => {
  const [pollId, , entity] = CipherId.fromClient(pollClientId)
  const poll = entity === 'poll' ? await dataLoader.get('polls').load(pollId) : undefined
  if (!poll) return new GraphQLError('Poll not found', {extensions: {code: 'NOT_FOUND'}})
  return poll
}
