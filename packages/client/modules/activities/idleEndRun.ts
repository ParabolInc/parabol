import {useSyncExternalStore} from 'react'
import type {MeetingTypeEnum} from '~/__generated__/MeetingCard_meeting.graphql'
import reportClientError from '~/utils/reportClientError'
import endMeetingsInSequence, {
  type EndMeetingOutcome,
  type EndMeetingsResult
} from './endMeetingsInSequence'

export interface IdleRunMeeting {
  id: string
  name: string
  meetingType: MeetingTypeEnum
  teamId: string
  teamName: string
}

export type IdleEndResult = EndMeetingsResult<IdleRunMeeting>

export interface IdleEndRun {
  meetings: readonly IdleRunMeeting[]
  index: number
}

let currentRun: IdleEndRun | null = null
const listeners = new Set<() => void>()

const publishRun = (run: IdleEndRun | null) => {
  currentRun = run
  listeners.forEach((listener) => listener())
}

export const getIdleEndRun = () => currentRun

export const subscribeToIdleEndRun = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const useIdleEndRun = () => useSyncExternalStore(subscribeToIdleEndRun, getIdleEndRun)

export const startIdleEndRun = (
  meetings: readonly IdleRunMeeting[],
  endMeeting: (meeting: IdleRunMeeting) => Promise<EndMeetingOutcome>,
  finishRun: (result: IdleEndResult) => Promise<void> | void
) => {
  if (currentRun || meetings.length === 0) return false
  publishRun({meetings, index: 0})
  endMeetingsInSequence(meetings, endMeeting, (index) => {
    if (index > 0) publishRun({meetings, index})
  })
    .then(finishRun)
    .catch(reportClientError)
    .finally(() => publishRun(null))
  return true
}
