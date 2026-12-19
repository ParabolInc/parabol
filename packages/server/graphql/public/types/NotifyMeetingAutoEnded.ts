import type {NotifyMeetingAutoEndedResolvers} from '../resolverTypes'

const NotifyMeetingAutoEnded: NotifyMeetingAutoEndedResolvers = {
  __isTypeOf: ({type}) => type === 'MEETING_AUTO_ENDED',
  meeting: ({meetingId}, _args, {dataLoader}) =>
    dataLoader.get('newMeetings').loadNonNull(meetingId)
}

export default NotifyMeetingAutoEnded
