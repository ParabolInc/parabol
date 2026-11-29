import type {Expression, ExpressionBuilder, SqlBool} from 'kysely'
import type {DB} from './types/pg'

export default function isNotificationVisible(viewerTeamIds: string[]) {
  return (eb: ExpressionBuilder<DB, 'Notification'>): Expression<SqlBool> => {
    const hasNoMeeting = eb('Notification.meetingId', 'is', null)
    if (viewerTeamIds.length === 0) return hasNoMeeting
    return eb.or([
      hasNoMeeting,
      eb.exists(
        eb
          .selectFrom('NewMeeting')
          .select(eb.lit(1).as('onViewerTeam'))
          .whereRef('NewMeeting.id', '=', 'Notification.meetingId')
          .where('NewMeeting.teamId', 'in', viewerTeamIds)
      )
    ])
  }
}
