import toTeamMemberId from '../../../../client/utils/relay/toTeamMemberId'
import isPostedChannel from '../../../notifications/isPostedChannel'
import {notificationEvents} from '../../../notifications/notificationEventWays'
import resolveNotificationWays from '../../../notifications/resolveNotificationWays'
import type {TeamNotificationPreferenceResolvers} from '../resolverTypes'

export type TeamNotificationPreferenceSource = {
  userId: string
  teamId: string
}

const TeamNotificationPreference: TeamNotificationPreferenceResolvers = {
  team: ({teamId}, _args, {dataLoader}) => dataLoader.get('teams').loadNonNull(teamId),
  isMuted: async ({userId, teamId}, _args, {dataLoader}) => {
    const teamMember = await dataLoader.get('teamMembers').load(toTeamMemberId(teamId, userId))
    return !!teamMember?.isNotificationMuted
  },
  channels: async ({userId, teamId}, _args, {dataLoader}) => {
    const channels = await dataLoader.get('notificationChannelsByUserId').load(userId)
    return channels.filter((channel) => channel.teamId === teamId).filter(isPostedChannel)
  },
  hasNoChannel: async ({userId, teamId}, _args, {dataLoader}) => {
    const channels = await dataLoader.get('notificationChannelsByUserId').load(userId)
    return channels.some((channel) => channel.teamId === teamId && channel.service === null)
  },
  events: async ({userId, teamId}, _args, {dataLoader}) => {
    const preferences = await dataLoader.get('notificationPreferencesByUserId').load(userId)
    if (!preferences.some((preference) => preference.teamId === teamId)) return null
    return notificationEvents.map((event) => ({
      event,
      ways: resolveNotificationWays(preferences, userId, teamId, event)
    }))
  }
}

export default TeamNotificationPreference
