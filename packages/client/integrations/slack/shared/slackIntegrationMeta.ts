import type {IntegrationMeta} from '../../../shared/integrations/IntegrationMeta'
import {Providers} from '../../../types/constEnums'

export const slackIntegrationMeta = {
  service: 'slack',
  title: Providers.SLACK_NAME,
  description: Providers.SLACK_DESC
} satisfies IntegrationMeta
