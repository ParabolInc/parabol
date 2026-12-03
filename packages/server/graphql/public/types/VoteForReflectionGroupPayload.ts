import MeetingMemberId from '../../../../client/shared/gqlIds/MeetingMemberId'
import {getUserId} from '../../../utils/authorization'
import type {VoteForReflectionGroupPayloadResolvers} from '../resolverTypes'

export type VoteForReflectionGroupPayloadSource = {
  meetingId: string
  userId: string
  reflectionGroupId: string
}

const VoteForReflectionGroupPayload: VoteForReflectionGroupPayloadResolvers = {
  meeting: (source, _args, {dataLoader}) => {
    return dataLoader.get('newMeetings').loadNonNull(source.meetingId)
  },
  meetingMember: async (source, _args, {authToken, dataLoader}) => {
    const {meetingId, userId} = source
    if (userId !== getUserId(authToken)) return null
    const meetingMemberId = MeetingMemberId.join(meetingId, userId)
    return (await dataLoader.get('meetingMembers').load(meetingMemberId)) ?? null
  },
  reflectionGroup: async (source, _args, {dataLoader}) => {
    return (await dataLoader.get('retroReflectionGroups').load(source.reflectionGroupId)) ?? null
  }
}

export default VoteForReflectionGroupPayload
