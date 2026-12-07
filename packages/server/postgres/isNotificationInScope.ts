import type {Expression, ExpressionBuilder, SqlBool} from 'kysely'
import type {DB} from './types/pg'

export type NotificationScope = {teamIds: string[]} | {orgIds: string[]} | {pageIds: number[]}

export default function isNotificationInScope(scope: NotificationScope) {
  return (eb: ExpressionBuilder<DB, 'Notification'>): Expression<SqlBool> => {
    if ('teamIds' in scope) {
      const {teamIds} = scope
      if (teamIds.length === 0) return eb.lit(false)
      return eb.or([
        eb('Notification.teamId', 'in', teamIds),
        eb.exists(
          eb
            .selectFrom('NewMeeting')
            .select(eb.lit(1).as('onTeam'))
            .whereRef('NewMeeting.id', '=', 'Notification.meetingId')
            .where('NewMeeting.teamId', 'in', teamIds)
        )
      ])
    }
    if ('orgIds' in scope) {
      const {orgIds} = scope
      if (orgIds.length === 0) return eb.lit(false)
      return eb.or([
        eb('Notification.orgId', 'in', orgIds),
        eb.exists(
          eb
            .selectFrom('DomainJoinRequest')
            .innerJoin('Organization', 'Organization.activeDomain', 'DomainJoinRequest.domain')
            .select(eb.lit(1).as('inOrg'))
            .whereRef('DomainJoinRequest.id', '=', 'Notification.domainJoinRequestId')
            .where('Organization.id', 'in', orgIds)
        ),
        eb.exists(
          eb
            .selectFrom('Organization')
            .select(eb.lit(1).as('inOrg'))
            .whereRef('Organization.activeDomain', '=', 'Notification.activeDomain')
            .where('Organization.id', 'in', orgIds)
        )
      ])
    }
    const {pageIds} = scope
    if (pageIds.length === 0) return eb.lit(false)
    return eb('Notification.pageId', 'in', pageIds)
  }
}
