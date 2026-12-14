import type {NotifierService} from 'parabol-client/shared/integrations/IntegrationMeta'
import {MattermostServerIntegration} from '../mattermost/MattermostServerIntegration'
import {MSTeamsServerIntegration} from '../msTeams/MSTeamsServerIntegration'
import {SlackServerIntegration} from '../slack/SlackServerIntegration'
import type {NotifierIntegrationDefinition} from './NotifierIntegrationDefinition'
import type {NotifyCapability} from './ServerIntegrationDefinition'

/**
 * The chat tools a team's meetings post to. They are kept apart from the other integrations, which registry.ts adds them to,
 * so that sending a notification does not load every issue tracker and the GraphQL schema with them
 */
export const serverNotifierIntegrations = {
  mattermost: new MattermostServerIntegration(),
  msTeams: new MSTeamsServerIntegration(),
  slack: new SlackServerIntegration()
} satisfies Record<NotifierService, NotifierIntegrationDefinition>

export const isNotifierService = (service: string): service is NotifierService =>
  Object.hasOwn(serverNotifierIntegrations, service)

export const getNotifyCapability = (service: string): NotifyCapability | null =>
  isNotifierService(service) ? serverNotifierIntegrations[service].capabilities.notify : null

export const listNotifyCapabilities = () =>
  Object.values<NotifierIntegrationDefinition>(serverNotifierIntegrations).map(
    ({service, capabilities}) => ({service, notify: capabilities.notify})
  )
