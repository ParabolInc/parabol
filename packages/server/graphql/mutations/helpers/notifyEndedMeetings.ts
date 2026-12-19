import {getNewDataLoader} from '../../../dataloader/getNewDataLoader'
import insertAndPublishNotifications from '../../../notifications/insertAndPublishNotifications'
import logError from '../../../utils/logError'
import buildIdleMeetingNotifications from './buildIdleMeetingNotifications'
import getIdleMeetingRecipients from './getIdleMeetingRecipients'
import type {EndedMeeting} from './sweepIdleMeetings'

/**
 * Tells each recipient, once per team in a run, which meetings the sweep just ended. By then the
 * meetings are ended for good, so the notice is a record and a failure to write it takes nothing
 * back. A failed write is logged and the other teams are still told; a failed recipient lookup is
 * logged and nobody is. Neither is thrown, so neither can hide that the meetings ended.
 *
 * A meeting leaves the sweep when it ends, so it is announced by at most one run. A failure here, or
 * a process that dies between the end and the notice, leaves a meeting nobody is told about.
 */
const notifyEndedMeetings = async (endedMeetings: EndedMeeting[]) => {
  if (endedMeetings.length === 0) return
  const dataLoader = getNewDataLoader('notifyEndedMeetings')
  try {
    const meetingIdsByRecipient = await getIdleMeetingRecipients(
      endedMeetings.map(({id}) => id),
      dataLoader
    )
    const longestIdleFirst = [...endedMeetings].sort(
      (a, b) => a.lastActivityAt.getTime() - b.lastActivityAt.getTime()
    )
    for (const [teamId, teamMeetings] of Map.groupBy(longestIdleFirst, ({teamId}) => teamId)) {
      const notifications = buildIdleMeetingNotifications(
        'MEETING_AUTO_ENDED',
        teamId,
        teamMeetings,
        meetingIdsByRecipient
      )
      if (notifications.length === 0) continue
      try {
        await insertAndPublishNotifications(notifications)
      } catch (e) {
        logError(e instanceof Error ? e : new Error(`Could not notify of meetings ended: ${e}`), {
          tags: {teamId, op: 'notifyEndedMeetings'}
        })
      }
    }
  } catch (e) {
    logError(e instanceof Error ? e : new Error(`Could not notify of meetings ended: ${e}`), {
      tags: {op: 'notifyEndedMeetings'}
    })
  } finally {
    dataLoader.dispose()
  }
}

export default notifyEndedMeetings
