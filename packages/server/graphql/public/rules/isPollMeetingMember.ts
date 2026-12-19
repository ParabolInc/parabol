import {GraphQLError} from 'graphql'
import {rule} from 'graphql-shield'
import type {RuleContext} from '../../graphql'
import {getResolverDotPath, type ResolverDotPath} from './getResolverDotPath'
import {checkMeetingMember} from './isMeetingMember'
import {loadPollFromClientId} from './loadPollFromClientId'

export const isPollMeetingMember = <T>(dotPath: ResolverDotPath<T>) =>
  rule(`isPollMeetingMember`, {cache: 'strict'})(async (source, args, context: RuleContext) => {
    const pollClientId = getResolverDotPath(dotPath, source, args)
    const poll = await loadPollFromClientId(pollClientId, context.dataLoader)
    if (poll instanceof GraphQLError) return poll
    if (!poll.meetingId) {
      return new GraphQLError('Poll is not in a meeting', {extensions: {code: 'NOT_FOUND'}})
    }
    return checkMeetingMember(poll.meetingId, context)
  })
