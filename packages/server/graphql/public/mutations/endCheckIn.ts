import {GraphQLError} from 'graphql'
import safeEndCheckIn from '../../mutations/helpers/safeEndCheckIn'
import type {MutationResolvers} from '../resolverTypes'

const endCheckIn: MutationResolvers['endCheckIn'] = async (_source, {meetingId}, context, info) => {
  const {dataLoader} = context

  // AUTH
  const meeting = await dataLoader.get('newMeetings').load(meetingId)
  if (!meeting) throw new GraphQLError('Meeting not found', {extensions: {code: 'NOT_FOUND'}})
  if (meeting.meetingType !== 'action') {
    throw new GraphQLError('Not a check-in meeting', {extensions: {code: 'BAD_USER_INPUT'}})
  }
  const {endedAt} = meeting

  // VALIDATION
  if (endedAt) throw new GraphQLError('Meeting already ended', {extensions: {code: 'CONFLICT'}})

  // RESOLUTION
  return safeEndCheckIn({meeting, context, info, isSeriesEnd: false})
}

export default endCheckIn
