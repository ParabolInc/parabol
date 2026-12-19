import type {ProcessRecurrencePayloadResolvers} from '../resolverTypes'

export type ProcessRecurrencePayloadSource = {
  meetingsStarted: number
  meetingsEnded: number
  remindersSent: number
  idleMeetingsMarked: number
  idleMeetingsEnded: number
}

const ProcessRecurrencePayload: ProcessRecurrencePayloadResolvers = {}

export default ProcessRecurrencePayload
