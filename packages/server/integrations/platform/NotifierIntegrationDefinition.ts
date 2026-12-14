import type {NotifierService} from 'parabol-client/shared/integrations/IntegrationMeta'
import loadTeamNotifierAuth from '../../notifications/loadTeamNotifierAuth'
import {
  type IntegrationCtx,
  type NotifyCapability,
  type ServerIntegrationCapabilities,
  ServerIntegrationDefinition
} from './ServerIntegrationDefinition'

export type NotifierCapabilities = ServerIntegrationCapabilities<never> & {notify: NotifyCapability}

/**
 * A chat tool a team's meetings post to. Its logins are never a default: each team's channel names the login it posts with,
 * so the login a member works with on a team is the one their channel for that team uses
 */
export abstract class NotifierIntegrationDefinition extends ServerIntegrationDefinition {
  abstract readonly service: NotifierService
  abstract readonly capabilities: NotifierCapabilities

  async getAuthRow({dataLoader, teamId, userId}: IntegrationCtx) {
    return loadTeamNotifierAuth({dataLoader, teamId, userId, service: this.service})
  }

  async resolveAuth(ctx: IntegrationCtx) {
    return this.getAuthRow(ctx)
  }
}
