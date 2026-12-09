import {GraphQLError} from 'graphql'
import type {Expression, ExpressionBuilder, SqlBool} from 'kysely'
import type {NotificationScopeInput} from '../graphql/public/resolverTypes'
import {CipherId} from '../utils/CipherId'
import type {DB} from './types/pg'

export type NotificationScope =
  | {teamIds: string[]}
  | {orgIds: string[]}
  | {pageIds: number[]}
  | {supportThreads: true}

const MAX_SCOPE_IDS = 100

const checkScopeIds = (fieldName: string, ids: string[]) => {
  if (ids.length > MAX_SCOPE_IDS) {
    throw new GraphQLError(`scope.${fieldName} takes at most ${MAX_SCOPE_IDS} ids`, {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
  if (ids.some((id) => id.includes('\u0000'))) {
    throw new GraphQLError(`An id in scope.${fieldName} contains an invalid character`, {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
  return ids
}

export const toNotificationScope = (
  scopeInput: NotificationScopeInput | null | undefined
): NotificationScope | null => {
  if (!scopeInput) return null
  if (scopeInput.teamIds) return {teamIds: checkScopeIds('teamIds', scopeInput.teamIds)}
  if (scopeInput.orgIds) return {orgIds: checkScopeIds('orgIds', scopeInput.orgIds)}
  if (scopeInput.pageIds) {
    const pageIds = checkScopeIds('pageIds', scopeInput.pageIds)
    return {pageIds: pageIds.map((pageId) => CipherId.fromClient(pageId)[0])}
  }
  if (!scopeInput.supportThreads) {
    throw new GraphQLError('scope.supportThreads must be true', {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
  return {supportThreads: true}
}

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
    if ('supportThreads' in scope) return eb.lit(false)
    const {pageIds} = scope
    if (pageIds.length === 0) return eb.lit(false)
    return eb('Notification.pageId', 'in', pageIds)
  }
}
