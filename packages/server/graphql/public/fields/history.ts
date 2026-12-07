import {GraphQLError} from 'graphql'
import {sql} from 'kysely'
import isNotificationInScope, {toNotificationScope} from '../../../postgres/isNotificationInScope'
import isNotificationVisible from '../../../postgres/isNotificationVisible'
import {
  decodeKeysetCursor,
  encodeKeysetCursor,
  isBeforeKeyset,
  type KeysetRow,
  keysetCreatedAt,
  keysetId,
  takeNewestFirst
} from '../../../postgres/queries/keysetCursor'
import {selectNotifications, selectTimelineEvent} from '../../../postgres/select'
import type {Timelineeventenum} from '../../../postgres/types/pg'
import {getUserId} from '../../../utils/authorization'
import type {UserResolvers} from '../resolverTypes'
import type {HistoryItemSource} from '../types/HistoryItem'

export const HISTORY_MAX_FIRST = 100

export const HISTORY_MEETING_EVENT_TYPES = [
  'retroComplete',
  'actionComplete',
  'POKER_COMPLETE',
  'TEAM_PROMPT_COMPLETE',
  'TEAM_HEALTH_COMPLETE'
] as const satisfies Timelineeventenum[]

const HISTORY_SCOPE_ARG_NAMES = {orgIds: 'orgId', teamIds: 'teamId', pageIds: 'pageId'}

type HistoryRow = HistoryItemSource & KeysetRow

const toSingleIdList = (id: string | null | undefined) =>
  id === null || id === undefined ? null : [id]

const decodeAfter = (after: string | null | undefined) => {
  if (after === null || after === undefined) return null
  const afterCursor = decodeKeysetCursor(after)
  if (!afterCursor) {
    throw new GraphQLError('after must be an endCursor from history', {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
  return afterCursor
}

export const history: NonNullable<UserResolvers['history']> = async (
  _source,
  {first, after, orgId, teamId, pageId},
  {authToken, dataLoader}
) => {
  if (first < 1 || first > HISTORY_MAX_FIRST) {
    throw new GraphQLError(`first must be between 1 and ${HISTORY_MAX_FIRST}`, {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
  const afterCursor = decodeAfter(after)
  const scope = toNotificationScope(
    {
      orgIds: toSingleIdList(orgId),
      teamIds: toSingleIdList(teamId),
      pageIds: toSingleIdList(pageId)
    },
    HISTORY_SCOPE_ARG_NAMES
  )
  const viewerId = getUserId(authToken)
  const teamMembers = await dataLoader.get('teamMembersByUserId').load(viewerId)
  const memberTeamIds = teamMembers.map((teamMember) => teamMember.teamId)
  const timelineTeamIds = !scope
    ? memberTeamIds
    : 'teamIds' in scope
      ? memberTeamIds.filter((memberTeamId) => scope.teamIds.includes(memberTeamId))
      : []
  const [timelineRows, notificationRows] = await Promise.all([
    timelineTeamIds.length === 0
      ? []
      : selectTimelineEvent()
          .where('userId', '=', viewerId)
          .where('isActive', '=', true)
          .where('type', 'in', [...HISTORY_MEETING_EVENT_TYPES])
          .where('teamId', 'in', timelineTeamIds)
          .$if(!!afterCursor, (qb) =>
            qb.where(
              isBeforeKeyset(
                sql.ref('TimelineEvent.createdAt'),
                sql.ref('TimelineEvent.id'),
                afterCursor!
              )
            )
          )
          .select(keysetCreatedAt(sql.ref('TimelineEvent.createdAt')).as('cursorCreatedAt'))
          .orderBy('createdAt', 'desc')
          .orderBy(keysetId(sql.ref('TimelineEvent.id')), 'desc')
          .limit(first + 1)
          .execute(),
    selectNotifications()
      .where('userId', '=', viewerId)
      .where(isNotificationVisible(authToken.tms))
      .$if(!!scope, (qb) => qb.where(isNotificationInScope(scope!)))
      .$if(!!afterCursor, (qb) =>
        qb.where(
          isBeforeKeyset(
            sql.ref('Notification.createdAt'),
            sql.ref('Notification.id'),
            afterCursor!
          )
        )
      )
      .select(keysetCreatedAt(sql.ref('Notification.createdAt')).as('cursorCreatedAt'))
      .orderBy('createdAt', 'desc')
      .orderBy(keysetId(sql.ref('Notification.id')), 'desc')
      .limit(first + 1)
      .execute()
  ])
  const {rows, hasNextPage} = takeNewestFirst<HistoryRow>(
    [
      timelineRows.map((row) => ({...row, historySource: 'timeline' as const})),
      notificationRows.map((row) => ({...row, historySource: 'notification' as const}))
    ],
    first
  )
  const edges = rows.map((row) => ({
    node: row,
    cursor: encodeKeysetCursor(row.cursorCreatedAt, row.id)
  }))
  return {
    edges,
    pageInfo: {
      hasNextPage,
      hasPreviousPage: false,
      startCursor: edges.at(0)?.cursor ?? null,
      endCursor: edges.at(-1)?.cursor ?? null
    }
  }
}
