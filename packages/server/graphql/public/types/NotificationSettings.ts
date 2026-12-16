import loadChatConnections from '../../../notifications/loadChatConnections'
import {notificationEvents} from '../../../notifications/notificationEventWays'
import resolveNotificationWays from '../../../notifications/resolveNotificationWays'
import isValid from '../../isValid'
import type {NotificationSettingsResolvers} from '../resolverTypes'

export type NotificationSettingsSource = {
  userId: string
}

const NotificationSettings: NotificationSettingsResolvers = {
  events: async ({userId}, _args, {dataLoader}) => {
    const preferences = await dataLoader.get('notificationPreferencesByUserId').load(userId)
    return notificationEvents.map((event) => ({
      event,
      ways: resolveNotificationWays(preferences, userId, null, event)
    }))
  },
  teams: async ({userId}, _args, {authToken, dataLoader}) => {
    const teams = (await dataLoader.get('teams').loadMany(authToken.tms)).filter(isValid)
    return teams
      .filter(({isArchived}) => !isArchived)
      .sort((teamA, teamB) => teamA.name.localeCompare(teamB.name))
      .map(({id: teamId}) => ({userId, teamId}))
  },
  organizations: async ({userId}, _args, {dataLoader}) => {
    const organizationUsers = await dataLoader.get('organizationUsersByUserId').load(userId)
    return organizationUsers.map(({orgId}) => ({userId, orgId}))
  },
  connections: ({userId}, _args, {dataLoader}) => loadChatConnections(dataLoader, userId),
  pushSubscriptionEndpoints: async ({userId}, _args, {dataLoader}) => {
    const pushSubscriptions = await dataLoader.get('pushSubscriptionsByUserId').load(userId)
    return pushSubscriptions.map(({endpoint}) => endpoint)
  }
}

export default NotificationSettings
