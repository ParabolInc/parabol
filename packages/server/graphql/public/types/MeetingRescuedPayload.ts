import type {MeetingRescuedPayloadResolvers} from '../resolverTypes'

export type MeetingRescuedPayloadSource = {meetingId: string}

const MeetingRescuedPayload: MeetingRescuedPayloadResolvers = {
  meeting: ({meetingId}, _args, {dataLoader}) => {
    return dataLoader.get('newMeetings').loadNonNull(meetingId)
  }
}

export default MeetingRescuedPayload
