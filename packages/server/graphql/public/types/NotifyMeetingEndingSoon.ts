import type {NotifyMeetingEndingSoonResolvers} from '../resolverTypes'

const NotifyMeetingEndingSoon: NotifyMeetingEndingSoonResolvers = {
  __isTypeOf: ({type}) => type === 'MEETING_ENDING_SOON',
  meeting: ({meetingId}, _args, {dataLoader}) =>
    dataLoader.get('newMeetings').loadNonNull(meetingId)
}

export default NotifyMeetingEndingSoon
