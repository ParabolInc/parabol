import graphql from 'babel-plugin-relay/macro'
import {type PreloadedQuery, useFragment, usePreloadedQuery} from 'react-relay'
import type {MyIntegrations_viewer$key} from '../../../../__generated__/MyIntegrations_viewer.graphql'
import type {MyIntegrationsQuery} from '../../../../__generated__/MyIntegrationsQuery.graphql'
import useDocumentTitle from '../../../../hooks/useDocumentTitle'
import {getNotifierClientIntegration} from '../../../../integrations/platform/registry'
import UserSettingsWrapper from '../UserSettingsWrapper/UserSettingsWrapper'
import AddIntegrationList from './AddIntegrationList'
import ChatConnectionCards from './ChatConnectionCards'
import {LOGIN_SERVICES} from './getLoginService'
import IntegrationServiceCard from './IntegrationServiceCard'

interface Props {
  queryRef: PreloadedQuery<MyIntegrationsQuery>
}

const query = graphql`
  query MyIntegrationsQuery {
    viewer {
      ...MyIntegrations_viewer
    }
  }
`

const MyIntegrations = ({queryRef}: Props) => {
  const data = usePreloadedQuery<MyIntegrationsQuery>(query, queryRef)
  const viewer = useFragment<MyIntegrations_viewer$key>(
    graphql`
      fragment MyIntegrations_viewer on User {
        preferredName
        integrations {
          id
          service
          accountName
          isDefault
          expiredAt
          provider {
            id
            scope
            ... on IntegrationProviderOAuth2 {
              serverBaseUrl
            }
            ... on IntegrationProviderOAuth1 {
              serverBaseUrl
            }
          }
          organizations {
            id
            name
          }
          teams {
            id
            name
            orgId
          }
        }
        integrationProviders {
          id
          service
          scope
          teamId
          orgId
          ... on IntegrationProviderOAuth2 {
            clientId
            serverBaseUrl
            tenantId
          }
          ... on IntegrationProviderOAuth1 {
            serverBaseUrl
          }
        }
        organizations {
          id
          name
        }
        teams {
          id
          name
          orgId
        }
        notificationSettings {
          connections {
            service
            connectionId
            name
            accountName
            provider {
              id
              teamId
              webhookUrl
            }
          }
        }
      }
    `,
    data.viewer
  )
  useDocumentTitle('My Integrations | Parabol', 'Integrations')
  const {integrations, integrationProviders, notificationSettings} = viewer
  const {connections} = notificationSettings
  const connectedServices = LOGIN_SERVICES.filter((service) =>
    integrations.some((integration) => integration.service === service)
  )
  const chatProviders = integrationProviders.filter(
    (provider) => !!getNotifierClientIntegration(provider.service)
  )
  const unconnectedProviders = integrationProviders.filter(
    (provider) => !connectedServices.includes(provider.service) && !chatProviders.includes(provider)
  )
  return (
    <UserSettingsWrapper>
      <div className='w-full max-w-[720px] pt-6 pb-12 text-fg-primary text-sm leading-5'>
        <h1 className='m-0 mb-4 font-semibold text-2xl leading-8'>Integrations</h1>
        {connectedServices.map((service) => (
          <IntegrationServiceCard
            key={service}
            service={service}
            logins={integrations.filter((integration) => integration.service === service)}
            providers={integrationProviders.filter((provider) => provider.service === service)}
            viewer={viewer}
          />
        ))}
        <ChatConnectionCards
          connections={connections}
          providers={chatProviders}
          viewerTeams={viewer.teams}
        />
        <AddIntegrationList
          providers={unconnectedProviders}
          chatProviders={chatProviders}
          connections={connections}
          viewerTeams={viewer.teams}
        />
      </div>
    </UserSettingsWrapper>
  )
}

export default MyIntegrations
