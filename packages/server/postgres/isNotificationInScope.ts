import {GraphQLError} from 'graphql'
import type {Expression, ExpressionBuilder, SqlBool} from 'kysely'
import {CipherId} from '../utils/CipherId'
import type {DB} from './types/pg'

export type NotificationScope = {teamIds: string[]} | {orgIds: string[]} | {pageIds: number[]}

const MAX_SCOPE_IDS = 100

type ScopeLists = {
  teamIds?: string[] | null
  orgIds?: string[] | null
  pageIds?: string[] | null
}

type ScopeArgNames = {teamIds: string; orgIds: string; pageIds: string}

export const toNotificationScope = (
  {teamIds, orgIds, pageIds}: ScopeLists,
  argNames: ScopeArgNames
): NotificationScope | null => {
  const argNameList = Object.values(argNames)
  const leadingArgNames = argNameList.slice(0, -1).join(', ')
  const lastArgName = argNameList.at(-1)
  const givenLists = [teamIds, orgIds, pageIds].filter((ids) => !!ids)
  if (givenLists.length > 1) {
    throw new GraphQLError(`Filter by ${leadingArgNames} or ${lastArgName}, not more than one`, {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
  if (givenLists.some((ids) => ids.length > MAX_SCOPE_IDS)) {
    throw new GraphQLError(
      `${leadingArgNames} and ${lastArgName} take at most ${MAX_SCOPE_IDS} ids`,
      {
        extensions: {code: 'BAD_USER_INPUT'}
      }
    )
  }
  if ([teamIds, orgIds].some((ids) => ids?.some((id) => id.includes('\u0000')))) {
    throw new GraphQLError('An id contains an invalid character', {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
  if (teamIds) return {teamIds}
  if (orgIds) return {orgIds}
  if (pageIds) return {pageIds: pageIds.map((pageId) => CipherId.fromClient(pageId)[0])}
  return null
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
    const {pageIds} = scope
    if (pageIds.length === 0) return eb.lit(false)
    return eb('Notification.pageId', 'in', pageIds)
  }
}
