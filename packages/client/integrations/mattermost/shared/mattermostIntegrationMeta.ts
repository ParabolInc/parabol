import type {IntegrationMeta} from '../../../shared/integrations/IntegrationMeta'
import {Providers} from '../../../types/constEnums'

export const mattermostIntegrationMeta = {
  service: 'mattermost',
  title: Providers.MATTERMOST_NAME,
  description: Providers.MATTERMOST_DESC
} satisfies IntegrationMeta
