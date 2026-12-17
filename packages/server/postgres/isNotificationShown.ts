import type {Expression, ExpressionBuilder, SqlBool} from 'kysely'
import type {HistoryShow} from '../graphql/public/fields/getHistoryShow'
import type {DB} from './types/pg'

export default function isNotificationShown(show: HistoryShow) {
  return (eb: ExpressionBuilder<DB, 'Notification'>): Expression<SqlBool> => {
    const {meetingTypes, includeNotifications} = show
    return eb.or([
      includeNotifications ? eb('Notification.meetingId', 'is', null) : eb.lit(false),
      meetingTypes.length === 0
        ? eb.lit(false)
        : eb.exists(
            eb
              .selectFrom('NewMeeting')
              .select(eb.lit(1).as('isShownMeeting'))
              .whereRef('NewMeeting.id', '=', 'Notification.meetingId')
              .where('NewMeeting.meetingType', 'in', meetingTypes)
          )
    ])
  }
}
