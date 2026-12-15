import type {RestoreCheckInRoundPayloadResolvers} from '../resolverTypes'

export type RestoreCheckInRoundPayloadSource = {meetingId: string}

const RestoreCheckInRoundPayload: RestoreCheckInRoundPayloadResolvers = {
  meeting: (source, _args, {dataLoader}) => {
    return dataLoader.get('newMeetings').loadNonNull(source.meetingId)
  }
}

export default RestoreCheckInRoundPayload
