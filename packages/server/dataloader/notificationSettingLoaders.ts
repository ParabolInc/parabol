import DataLoader from 'dataloader'
import isValid from '../graphql/isValid'
import type {
  ChatService,
  NotificationEvent,
  NotificationWay
} from '../notifications/notificationEventWays'
import resolveNotificationWays from '../notifications/resolveNotificationWays'
import getKysely from '../postgres/getKysely'
import {selectNotificationChannels, selectNotificationPreferences} from '../postgres/select'
import type {NotificationChannel, NotificationPreference} from '../postgres/types'
import type {TIntegrationProvider} from '../postgres/types/IntegrationProvider'
import type RootDataLoader from './RootDataLoader'

interface NotificationWaysKey {
  userId: string
  /** null for something no team is part of, such as a page being shared */
  teamId: string | null
  event: NotificationEvent
}

export interface TeamNotificationChannel {
  userId: string
  service: ChatService
  connectionId: string | null
  channelId: string | null
  directChannelId: string | null
  /** true when the team has no channel of its own and this is its organization's default */
  isDefault: boolean
}

/** What a user chose for each event, before their mute of a team is applied */
export const notificationPreferencesByUserId = (parent: RootDataLoader) => {
  return new DataLoader<string, NotificationPreference[], string>(
    async (userIds) => {
      const preferences = await selectNotificationPreferences()
        .where('userId', 'in', userIds)
        .execute()
      return userIds.map((userId) =>
        preferences.filter((preference) => preference.userId === userId)
      )
    },
    {...parent.dataLoaderOptions}
  )
}

/** The ways a user gets an event from a team: none when they muted the team, else their choice for the team, else for all teams, else the default */
export const notificationWays = (parent: RootDataLoader) => {
  return new DataLoader<NotificationWaysKey, readonly NotificationWay[], string>(
    async (keys) => {
      const userIds = [...new Set(keys.map(({userId}) => userId))]
      const teamIds = [...new Set(keys.flatMap(({teamId}) => teamId ?? []))]
      const [preferencesByUser, mutedTeamMembers] = await Promise.all([
        parent.get('notificationPreferencesByUserId').loadMany(userIds),
        teamIds.length === 0
          ? []
          : getKysely()
              .selectFrom('TeamMember')
              .select(['teamId', 'userId'])
              .where('userId', 'in', userIds)
              .where('teamId', 'in', teamIds)
              .where('isNotificationMuted', '=', true)
              .execute()
      ])
      const preferences = preferencesByUser.flatMap((userPreferences) =>
        userPreferences instanceof Error ? [] : userPreferences
      )
      return keys.map(({userId, teamId, event}) => {
        const isMuted = mutedTeamMembers.some(
          (teamMember) => teamMember.userId === userId && teamMember.teamId === teamId
        )
        return isMuted ? [] : resolveNotificationWays(preferences, userId, teamId, event)
      })
    },
    {
      ...parent.dataLoaderOptions,
      cacheKeyFn: ({userId, teamId, event}) => `${userId}:${teamId}:${event}`
    }
  )
}

/**
 * Where each person's chat tools post for a team: the team's own channels,
 * else their default for its organization when they are on the team and gave it no channel of its own
 */
export const notificationChannelsByTeamId = (parent: RootDataLoader) => {
  return new DataLoader<string, TeamNotificationChannel[], string>(
    async (teamIds) => {
      const [teamChannels, defaultChannels] = await Promise.all([
        selectNotificationChannels().where('teamId', 'in', teamIds).execute(),
        selectNotificationChannels()
          .innerJoin('Team', 'Team.orgId', 'NotificationChannel.orgId')
          .innerJoin('TeamMember', (join) =>
            join
              .onRef('TeamMember.teamId', '=', 'Team.id')
              .onRef('TeamMember.userId', '=', 'NotificationChannel.userId')
          )
          .select('Team.id as defaultForTeamId')
          .where('Team.id', 'in', teamIds)
          .where('TeamMember.isNotRemoved', '=', true)
          .where('NotificationChannel.service', 'is not', null)
          .execute()
      ])
      return teamIds.map((teamId) => {
        const ownChannels = teamChannels.filter((channel) => channel.teamId === teamId)
        const userIdsWithOwnChannel = new Set(ownChannels.map(({userId}) => userId))
        const inheritedChannels = defaultChannels.filter(
          (channel) =>
            channel.defaultForTeamId === teamId && !userIdsWithOwnChannel.has(channel.userId)
        )
        return [
          ...ownChannels.map((channel) => ({...channel, isDefault: false})),
          ...inheritedChannels.map((channel) => ({...channel, isDefault: true}))
        ].flatMap(({userId, service, connectionId, channelId, directChannelId, isDefault}) =>
          service ? {userId, service, connectionId, channelId, directChannelId, isDefault} : []
        )
      })
    },
    {...parent.dataLoaderOptions}
  )
}

/** Every channel a user set, for a team or as an organization's default, and each team's "No channel" */
export const notificationChannelsByUserId = (parent: RootDataLoader) => {
  return new DataLoader<string, NotificationChannel[], string>(
    async (userIds) => {
      const channels = await selectNotificationChannels()
        .where('NotificationChannel.userId', 'in', userIds)
        .orderBy('NotificationChannel.id')
        .execute()
      return userIds.map((userId) => channels.filter((channel) => channel.userId === userId))
    },
    {...parent.dataLoaderOptions}
  )
}

/** The webhooks a user turned on, whichever team that was for */
export const webhookProvidersByUserId = (parent: RootDataLoader) => {
  return new DataLoader<string, TIntegrationProvider[], string>(
    async (userIds) => {
      const webhookLogins = await getKysely()
        .selectFrom('Integration')
        .innerJoin('IntegrationProvider', 'IntegrationProvider.id', 'Integration.providerId')
        .select(['Integration.userId', 'Integration.providerId'])
        .distinct()
        .where('Integration.userId', 'in', userIds)
        .where('Integration.isActive', '=', true)
        .where('IntegrationProvider.authStrategy', '=', 'webhook')
        .orderBy('Integration.providerId')
        .execute()
      return Promise.all(
        userIds.map(async (userId) => {
          const providers = await parent
            .get('integrationProviders')
            .loadMany(
              webhookLogins
                .filter((login) => login.userId === userId)
                .map((login) => login.providerId)
            )
          return providers.filter(isValid)
        })
      )
    },
    {...parent.dataLoaderOptions}
  )
}

/** The browsers a user allowed to show notifications */
export const pushSubscriptionsByUserId = (parent: RootDataLoader) => {
  return new DataLoader<string, {userId: string; endpoint: string}[], string>(
    async (userIds) => {
      const pushSubscriptions = await getKysely()
        .selectFrom('PushSubscription')
        .select(['userId', 'endpoint'])
        .where('userId', 'in', userIds)
        .orderBy('id')
        .execute()
      return userIds.map((userId) =>
        pushSubscriptions.filter((pushSubscription) => pushSubscription.userId === userId)
      )
    },
    {...parent.dataLoaderOptions}
  )
}
