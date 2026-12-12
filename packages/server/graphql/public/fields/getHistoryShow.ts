import {GraphQLError} from 'graphql'
import type {NotificationScope} from '../../../postgres/isNotificationInScope'
import type {Timelineeventenum} from '../../../postgres/types/pg'
import type {DataLoaderWorker} from '../../graphql'
import isValid from '../../isValid'
import type {MeetingTypeEnum} from '../resolverTypes'

export const HISTORY_MEETING_EVENT_TYPE_BY_MEETING_TYPE: Record<
  MeetingTypeEnum,
  Timelineeventenum
> = {
  retrospective: 'retroComplete',
  action: 'actionComplete',
  poker: 'POKER_COMPLETE',
  teamPrompt: 'TEAM_PROMPT_COMPLETE',
  teamHealth: 'TEAM_HEALTH_COMPLETE'
}

const ALL_MEETING_TYPES = Object.keys(
  HISTORY_MEETING_EVENT_TYPE_BY_MEETING_TYPE
) as MeetingTypeEnum[]

export interface HistoryShow {
  meetingTypes: MeetingTypeEnum[]
  includeNotifications: boolean
}

export const isHistoryShowAsked = (
  meetingTypes: MeetingTypeEnum[] | null | undefined,
  includeNotifications: boolean | null | undefined
) => meetingTypes != null || includeNotifications != null

export const getHistoryShow = (
  scope: NotificationScope | null,
  meetingTypes: MeetingTypeEnum[] | null | undefined,
  includeNotifications: boolean | null | undefined
): HistoryShow | null => {
  if (!scope || !('teamIds' in scope || 'orgIds' in scope)) {
    if (!isHistoryShowAsked(meetingTypes, includeNotifications)) return null
    throw new GraphQLError(
      'meetingTypes and includeNotifications need a team or organization scope',
      {
        extensions: {code: 'BAD_USER_INPUT'}
      }
    )
  }
  const defaultMeetingTypes = 'teamIds' in scope ? ALL_MEETING_TYPES : []
  const show = {
    meetingTypes: [...new Set(meetingTypes ?? defaultMeetingTypes)],
    includeNotifications: includeNotifications ?? true
  }
  if (show.meetingTypes.length === 0 && !show.includeNotifications) {
    throw new GraphQLError('History needs meetings or notifications to show', {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
  return show
}

export const getHistoryTimelineTeamIds = async (
  scope: NotificationScope | null,
  memberTeamIds: string[],
  dataLoader: DataLoaderWorker
): Promise<string[]> => {
  if (!scope) return memberTeamIds
  if ('teamIds' in scope) {
    return memberTeamIds.filter((memberTeamId) => scope.teamIds.includes(memberTeamId))
  }
  if (!('orgIds' in scope)) return []
  const memberTeams = (await dataLoader.get('teams').loadMany(memberTeamIds)).filter(isValid)
  return memberTeams.filter(({orgId}) => scope.orgIds.includes(orgId)).map(({id}) => id)
}
