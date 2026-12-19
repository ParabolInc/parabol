import {GraphQLError} from 'graphql'
import {rule} from 'graphql-shield'
import {getUserId} from '../../../utils/authorization'
import type {RuleContext} from '../../graphql'
import {getResolverDotPath, type ResolverDotPath} from './getResolverDotPath'
import {loadPollFromClientId} from './loadPollFromClientId'

export const isPollAuthorOrFacilitator = <T>(dotPath: ResolverDotPath<T>) =>
  rule(`isPollAuthorOrFacilitator`, {cache: 'strict'})(
    async (source, args, context: RuleContext) => {
      const pollClientId = getResolverDotPath(dotPath, source, args)
      const {dataLoader, authToken} = context
      const poll = await loadPollFromClientId(pollClientId, dataLoader)
      if (poll instanceof GraphQLError) return poll
      const viewerId = getUserId(authToken)
      if (poll.createdById === viewerId) return true
      const meeting = poll.meetingId
        ? await dataLoader.get('newMeetings').load(poll.meetingId)
        : null
      if (meeting?.facilitatorUserId === viewerId) return true
      return new GraphQLError('Only the poll author or the meeting facilitator can do this', {
        extensions: {code: 'FORBIDDEN'}
      })
    }
  )
