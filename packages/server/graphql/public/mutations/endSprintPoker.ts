import {GraphQLError} from 'graphql'
import safeEndSprintPoker from '../../mutations/helpers/safeEndSprintPoker'
import type {MutationResolvers} from '../resolverTypes'

const endSprintPoker: MutationResolvers['endSprintPoker'] = async (
  _source,
  {meetingId},
  context,
  info
) => {
  const {dataLoader} = context

  // AUTH
  const meeting = await dataLoader.get('newMeetings').load(meetingId)
  if (!meeting) throw new GraphQLError('Meeting not found', {extensions: {code: 'NOT_FOUND'}})
  if (meeting.meetingType !== 'poker') {
    throw new GraphQLError('Meeting is not a poker meeting', {extensions: {code: 'BAD_USER_INPUT'}})
  }
  const {endedAt} = meeting

  // VALIDATION
  if (endedAt) throw new GraphQLError('Meeting already ended', {extensions: {code: 'CONFLICT'}})

  // RESOLUTION
  return safeEndSprintPoker({meeting, context, info, isSeriesEnd: false})
}

export default endSprintPoker
