import type {
  MeetingTypeEnum,
  NotificationScopeInput
} from '../../../__generated__/HistoryRouteQuery.graphql'
import isScopeKind from '../scope/isScopeKind'
import {SCOPE_ID_PARAMS, type ScopeKind} from '../scope/ScopeFilterValue'
import isSupportChatOn from '../support/isSupportChatOn'
import getHistoryShowParam from './getHistoryShowParam'
import {
  HISTORY_MEETING_TYPES,
  type HistoryShowKind,
  type HistoryShowValue
} from './historyShowChoices'
import parseHistoryShow from './parseHistoryShow'

export const HISTORY_FIRST = 50

export const HISTORY_PAGE_SEARCH_MAX_LENGTH = 200

const SCOPE_INPUTS: Record<ScopeKind, (id: string) => NotificationScopeInput> = {
  organization: (id) => ({orgIds: [id]}),
  team: (id) => ({teamIds: [id]}),
  page: (id) => ({pageIds: [id]})
}

const getNormalizedSearchValue = (value: unknown) =>
  Array.isArray(value) ? JSON.stringify(value) : value

interface HistoryScopeVariables {
  scope: NotificationScopeInput | null
  meetingTypes: MeetingTypeEnum[] | null
  includeNotifications: boolean | null
}

const NO_SHOW_VARIABLES = {meetingTypes: null, includeNotifications: null}

const getHistoryShowVariables = (
  kind: HistoryShowKind,
  showParam: unknown
): Pick<HistoryScopeVariables, 'meetingTypes' | 'includeNotifications'> => {
  const shownValues = parseHistoryShow(kind, showParam)
  if (getHistoryShowParam(kind, shownValues) === undefined) return NO_SHOW_VARIABLES
  const isShown = (value: HistoryShowValue) => shownValues.includes(value)
  const includeNotifications = isShown('notifications')
  if (kind === 'organization') {
    return {
      meetingTypes: isShown('meetings') ? [...HISTORY_MEETING_TYPES] : [],
      includeNotifications
    }
  }
  return {meetingTypes: HISTORY_MEETING_TYPES.filter(isShown), includeNotifications}
}

export const getHistoryScopeVariables = (
  search: Record<string, unknown>
): HistoryScopeVariables => {
  const about = getNormalizedSearchValue(search.about)
  if (about === 'support') {
    return {scope: isSupportChatOn() ? {supportThreads: true} : null, ...NO_SHOW_VARIABLES}
  }
  if (!isScopeKind(about)) return {scope: null, ...NO_SHOW_VARIABLES}
  const id = getNormalizedSearchValue(search[SCOPE_ID_PARAMS[about]])
  if (typeof id !== 'string' || !id) return {scope: null, ...NO_SHOW_VARIABLES}
  const scope = SCOPE_INPUTS[about](id)
  if (about === 'page') return {scope, ...NO_SHOW_VARIABLES}
  return {scope, ...getHistoryShowVariables(about, search.show)}
}
