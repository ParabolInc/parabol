import {getNewDataLoader} from '../../../dataloader/getNewDataLoader'
import generateUID from '../../../generateUID'
import insertAndPublishNotifications from '../../../notifications/insertAndPublishNotifications'
import getKysely from '../../../postgres/getKysely'
import logError from '../../../utils/logError'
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
 * Tells each recipient, once per team, that the meetings just marked will end on their own.
 * The notice is the only warning anyone gets, so a mark whose notice cannot be written is taken back:
 * the meeting is still idle, so the next run marks it again and retries. A team that fails does not
 * stop the others.
 *
 * That covers a notice that fails, not a process that dies. The mark has committed by the time the
 * notices are written, and insertAndPublishNotifications cannot join a transaction, so a crash
 * between the two leaves a marked meeting nobody was told about, and it still ends on its date.
 *
 * What it is handed is what the mark wrote, and a rescue can land any time after that commits. The
 * meetings are read again right before the notices are written, so a rescue that has landed by then
 * is left out. One that lands later is left to the notification, which reads the deadline when shown
 */
const notifyMarkedMeetings = async (markedMeetings: MarkedMeeting[]): Promise<MarkedMeeting[]> => {
  if (markedMeetings.length === 0) return []
  const markedMeetingIds = markedMeetings.map(({id}) => id)
  const dataLoader = getNewDataLoader('notifyMarkedMeetings')
  try {
    const meetingIdsByRecipient = await getIdleMeetingRecipients(markedMeetingIds, dataLoader)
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
      const notifications = [...meetingIdsByRecipient].flatMap(([userId, recipientMeetingIds]) => {
        const recipientMeetings = teamMeetings.filter(({id}) => recipientMeetingIds.includes(id))
        const [oldestMeeting] = recipientMeetings
        if (!oldestMeeting) return []
        return [
          {
            id: generateUID(),
            type: 'MEETING_ENDING_SOON' as const,
            userId,
            teamId,
            meetingId: oldestMeeting.id,
            meetingCount: recipientMeetings.length
          }
        ]
      })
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
