import {GraphQLError} from 'graphql'
import {sql} from 'kysely'
import isNotificationInScope, {toNotificationScope} from '../../../postgres/isNotificationInScope'
import isNotificationShown from '../../../postgres/isNotificationShown'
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
import getSupportHistoryRows, {type SupportHistoryRow} from '../../../support/getSupportHistoryRows'
import {getUserId} from '../../../utils/authorization'
import getWhatsNewHistoryRows from '../../../whatsNew/getWhatsNewHistoryRows'
import type {UserResolvers} from '../resolverTypes'
import type {HistoryItemSource} from '../types/HistoryItem'
import {
  getHistoryShow,
  getHistoryTimelineTeamIds,
  HISTORY_MEETING_EVENT_TYPE_BY_MEETING_TYPE,
  isHistoryShowAsked
} from './getHistoryShow'

export const HISTORY_MAX_FIRST = 100

export const HISTORY_MEETING_EVENT_TYPES = [
  'retroComplete',
  'actionComplete',
  'POKER_COMPLETE',
  'TEAM_PROMPT_COMPLETE',
  'TEAM_HEALTH_COMPLETE'
] as const satisfies Timelineeventenum[]

type HistoryRow = Exclude<HistoryItemSource, {historySource: 'supportThread'}> & KeysetRow
type HistoryKeysetRow = HistoryRow | SupportHistoryRow

const toHistoryItem = (row: HistoryKeysetRow): HistoryItemSource =>
  row.historySource === 'supportThread'
    ? {...row.supportThread, historySource: 'supportThread'}
    : row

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
  {first, after, scope: scopeInput, meetingTypes, includeNotifications},
  {authToken, dataLoader}
) => {
  if (first < 1 || first > HISTORY_MAX_FIRST) {
    throw new GraphQLError(`first must be between 1 and ${HISTORY_MAX_FIRST}`, {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
  const afterCursor = decodeAfter(after)
  const scope = toNotificationScope(scopeInput)
  const show = getHistoryShow(scope, meetingTypes, includeNotifications)
  const isShowAsked = isHistoryShowAsked(meetingTypes, includeNotifications)
  const timelineEventTypes = show
    ? show.meetingTypes.map(
        (meetingType) => HISTORY_MEETING_EVENT_TYPE_BY_MEETING_TYPE[meetingType]
      )
    : [...HISTORY_MEETING_EVENT_TYPES]
  const viewerId = getUserId(authToken)
  const teamMembers = await dataLoader.get('teamMembersByUserId').load(viewerId)
  const memberTeamIds = teamMembers.map((teamMember) => teamMember.teamId)
  const timelineTeamIds =
    timelineEventTypes.length === 0
      ? []
      : await getHistoryTimelineTeamIds(scope, memberTeamIds, dataLoader)
  const [timelineRows, notificationRows, whatsNewRows, supportRows] = await Promise.all([
    timelineTeamIds.length === 0
      ? []
      : selectTimelineEvent()
          .where('userId', '=', viewerId)
          .where('isActive', '=', true)
          .where('type', 'in', timelineEventTypes)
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
      .$if(!!show && isShowAsked, (qb) => qb.where(isNotificationShown(show!)))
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
      .execute(),
    scope ? [] : getWhatsNewHistoryRows(viewerId, dataLoader, afterCursor),
    show && !show.includeNotifications
      ? []
      : getSupportHistoryRows(viewerId, dataLoader, scope, afterCursor)
  ])
  const {rows, hasNextPage} = takeNewestFirst<HistoryKeysetRow>(
    [
      timelineRows.map((row) => ({...row, historySource: 'timeline' as const})),
      notificationRows.map((row) => ({...row, historySource: 'notification' as const})),
      whatsNewRows,
      supportRows
    ],
    first
  )
  const edges = rows.map((row) => ({
    node: toHistoryItem(row),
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
