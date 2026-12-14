import type {IntegrationMeta} from '../../../shared/integrations/IntegrationMeta'
import {Providers} from '../../../types/constEnums'

export const msTeamsIntegrationMeta = {
  service: 'msTeams',
  title: Providers.MSTEAMS_NAME,
  description: Providers.MSTEAMS_DESC
} satisfies IntegrationMeta
