import type {MyIntegrations_viewer$data} from '../../../../__generated__/MyIntegrations_viewer.graphql'

export type IntegrationLogin = MyIntegrations_viewer$data['integrations'][number]
export type LoginProvider = MyIntegrations_viewer$data['integrationProviders'][number]
export type ViewerOrganization = MyIntegrations_viewer$data['organizations'][number]
export type ViewerTeam = MyIntegrations_viewer$data['teams'][number]
export type ChatConnection =
  MyIntegrations_viewer$data['notificationSettings']['connections'][number]
