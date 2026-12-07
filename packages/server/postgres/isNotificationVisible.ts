import type {Expression, ExpressionBuilder, SqlBool} from 'kysely'
import type {DB} from './types/pg'

const RETIRED_NOTIFICATION_TYPES = [
  'MENTIONED',
  'TEAMS_LIMIT_REMINDER',
  'TEAMS_LIMIT_EXCEEDED'
] as const

export default function isNotificationVisible(viewerTeamIds: string[]) {
  return (eb: ExpressionBuilder<DB, 'Notification'>): Expression<SqlBool> => {
    const isNotRetired = eb('Notification.type', 'not in', RETIRED_NOTIFICATION_TYPES)
    const hasNoMeeting = eb('Notification.meetingId', 'is', null)
    if (viewerTeamIds.length === 0) return eb.and([isNotRetired, hasNoMeeting])
    return eb.and([
      isNotRetired,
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
