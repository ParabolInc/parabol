import type {Expression, ExpressionBuilder, SqlBool} from 'kysely'
import type {DB} from './types/pg'

const RETIRED_NOTIFICATION_TYPES = [
  'MENTIONED',
  'TEAMS_LIMIT_REMINDER',
  'TEAMS_LIMIT_EXCEEDED'
] as const

/**
 * Which of a viewer's notifications they may read: not a retired type, and a notification about a
 * meeting only when the meeting is on one of the viewer's teams.
 *
 * A MEETING_ENDING_SOON row is hidden, not deleted, once its meeting has ended, because
 * MEETING_AUTO_ENDED says so from then on. The hide does not look for that notice. If it was never
 * written (its insert failed and was only logged, the recipient lookup threw, or the process died
 * between the ends and the notice) nothing is left to show that the meeting ended. That is accepted:
 * tying the hide to a matching MEETING_AUTO_ENDED row cannot work for a warning that covers several
 * meetings, since it names only one, and would leave two rows for one event.
 */
export default function isNotificationVisible(viewerTeamIds: string[]) {
  return (eb: ExpressionBuilder<DB, 'Notification'>): Expression<SqlBool> => {
    const isNotRetired = eb('Notification.type', 'not in', RETIRED_NOTIFICATION_TYPES)
    const isNotWarningAboutEndedMeeting = eb.not(
      eb.and([
        eb('Notification.type', '=', 'MEETING_ENDING_SOON'),
        eb.exists(
          eb
            .selectFrom('NewMeeting')
            .select(eb.lit(1).as('hasEnded'))
            .whereRef('NewMeeting.id', '=', 'Notification.meetingId')
            .where('NewMeeting.endedAt', 'is not', null)
        )
      ])
    )
    const hasNoMeeting = eb('Notification.meetingId', 'is', null)
    if (viewerTeamIds.length === 0) return eb.and([isNotRetired, hasNoMeeting])
    return eb.and([
      isNotRetired,
      isNotWarningAboutEndedMeeting,
      eb.or([
        hasNoMeeting,
        eb.exists(
          eb
            .selectFrom('NewMeeting')
            .select(eb.lit(1).as('onViewerTeam'))
            .whereRef('NewMeeting.id', '=', 'Notification.meetingId')
            .where('NewMeeting.teamId', 'in', viewerTeamIds)
        )
      ])
    ])
  }
}
