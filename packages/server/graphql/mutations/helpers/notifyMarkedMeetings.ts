import {getNewDataLoader} from '../../../dataloader/getNewDataLoader'
import insertAndPublishNotifications from '../../../notifications/insertAndPublishNotifications'
import getKysely from '../../../postgres/getKysely'
import logError from '../../../utils/logError'
import buildIdleMeetingNotifications from './buildIdleMeetingNotifications'
import getIdleMeetingRecipients from './getIdleMeetingRecipients'
import type {MarkedMeeting} from './sweepIdleMeetings'

const takeBackMark = async (meetingIds: string[]) => {
  if (meetingIds.length === 0) return
  await getKysely()
    .updateTable('NewMeeting')
    .set({autoEndsAt: null})
    .where('id', 'in', meetingIds)
    .where('endedAt', 'is', null)
    .where('autoEndsAt', 'is not', null)
    .execute()
    .catch((e) => {
      logError(e instanceof Error ? e : new Error(`takeBackMark failed: ${e}`), {
        tags: {op: 'notifyMarkedMeetings.takeBackMark'}
      })
    })
}

/**
 * Send each person one warning per team. If we can't save a team's warnings, clear
 * that team's deadlines so the next sweep can try again. If we can't look up the
 * recipients, clear the deadlines for the whole batch.
 *
 * We save deadlines and warnings separately. A crash between those writes can
 * leave a meeting scheduled to end without anyone getting a warning.
 */
const notifyMarkedMeetings = async (markedMeetings: MarkedMeeting[]): Promise<MarkedMeeting[]> => {
  if (markedMeetings.length === 0) return []
  const markedMeetingIds = markedMeetings.map(({id}) => id)
  const dataLoader = getNewDataLoader('notifyMarkedMeetings')
  try {
    const meetingIdsByRecipient = await getIdleMeetingRecipients(markedMeetingIds, dataLoader)
    // Someone may have resumed a meeting while we looked up recipients. Skip it here.
    // If they resume it later, the notification shows the current deadline.
    const stillMarkedMeetings = await getKysely()
      .selectFrom('NewMeeting')
      .select(['id', 'teamId'])
      .where('id', 'in', markedMeetingIds)
      .where('endedAt', 'is', null)
      .where('autoEndsAt', 'is not', null)
      .orderBy('lastActivityAt')
      .execute()
    const stillMarkedMeetingsByTeamId = Map.groupBy(stillMarkedMeetings, ({teamId}) => teamId)
    const takenBackMeetingIds = new Set<string>()
    for (const [teamId, teamMeetings] of stillMarkedMeetingsByTeamId) {
      const notifications = buildIdleMeetingNotifications(
        'MEETING_ENDING_SOON',
        teamId,
        teamMeetings,
        meetingIdsByRecipient
      )
      if (notifications.length === 0) continue
      try {
        await insertAndPublishNotifications(notifications)
      } catch (e) {
        logError(e instanceof Error ? e : new Error(`Could not notify of meetings ending: ${e}`), {
          tags: {teamId, op: 'notifyMarkedMeetings'}
        })
        const teamMeetingIds = teamMeetings.map(({id}) => id)
        await takeBackMark(teamMeetingIds)
        teamMeetingIds.forEach((id) => takenBackMeetingIds.add(id))
      }
    }
    const stillMarkedIds = new Set(stillMarkedMeetings.map(({id}) => id))
    return markedMeetings.filter(({id}) => stillMarkedIds.has(id) && !takenBackMeetingIds.has(id))
  } catch (e) {
    logError(e instanceof Error ? e : new Error(`Could not notify of meetings ending: ${e}`), {
      tags: {op: 'notifyMarkedMeetings'}
    })
    await takeBackMark(markedMeetingIds)
    return []
  } finally {
    dataLoader.dispose()
  }
}

export default notifyMarkedMeetings
