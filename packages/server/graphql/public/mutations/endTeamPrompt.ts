import {GraphQLError} from 'graphql'
import safeEndTeamPrompt from '../../mutations/helpers/safeEndTeamPrompt'
import type {MutationResolvers} from '../resolverTypes'

const endTeamPrompt: MutationResolvers['endTeamPrompt'] = async (
  _source,
  {meetingId},
  context,
  info
) => {
  const {dataLoader} = context

  // AUTH
  const meeting = await dataLoader.get('newMeetings').load(meetingId)
  if (!meeting) throw new GraphQLError('Meeting not found', {extensions: {code: 'NOT_FOUND'}})
  if (meeting.meetingType !== 'teamPrompt') {
    throw new GraphQLError('Meeting type is not teamPrompt', {extensions: {code: 'BAD_USER_INPUT'}})
  }
  return safeEndTeamPrompt({meeting, context, info, isSeriesEnd: false})
}

export default endTeamPrompt
