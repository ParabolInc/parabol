import {GraphQLError} from 'graphql'
import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import toTeamMemberId from 'parabol-client/utils/relay/toTeamMemberId'
import getKysely from '../../../postgres/getKysely'
import {getUserId, isTeamMember} from '../../../utils/authorization'
import getPubSub from '../../../utils/getPubSub'
import {broadcastSubscription} from '../broadcastSubscription'
import type {SubscriptionResolvers} from '../resolverTypes'

const meetingSubscription: SubscriptionResolvers['meetingSubscription'] = {
  subscribe: async (_source, {meetingId}, context) => {
    const {authToken} = context
    // AUTH
    const viewerId = getUserId(authToken)
    const meetingMemberId = toTeamMemberId(meetingId, viewerId)
    const meetingMember = await getKysely()
      .selectFrom('MeetingMember')
      .select('teamId')
      .where('id', '=', meetingMemberId)
      .executeTakeFirst()
    // the meeting members of an ended meeting stay after they leave its team
    if (!meetingMember || !isTeamMember(authToken, meetingMember.teamId)) {
      throw new GraphQLError('Not invited to the meeting. Cannot subscribe', {
        extensions: {code: 'FORBIDDEN'}
      })
    }

    // RESOLUTION
    const channelName = `${SubscriptionChannel.MEETING}.${meetingId}`
    const iter = await getPubSub().subscribe([channelName])
    return broadcastSubscription(iter, context)
  }
}

export default meetingSubscription
