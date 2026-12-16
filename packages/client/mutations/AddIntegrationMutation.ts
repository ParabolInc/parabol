import graphql from 'babel-plugin-relay/macro'
import {commitMutation} from 'react-relay'
import type {AddIntegrationMutation as TAddIntegrationMutation} from '../__generated__/AddIntegrationMutation.graphql'
import type {AddIntegrationMutation_notification$data} from '../__generated__/AddIntegrationMutation_notification.graphql'
import type {SharedUpdater, StandardMutation} from '../types/relayMutations'

graphql`
  fragment AddIntegrationMutation_notification on AddIntegrationPayload {
    service
    user {
      ...MyIntegrations_viewer
      ...MyNotifications_viewer
    }
    teamMember {
      ...useIsIntegrated_teamMember
      services {
        isAvailable
        isConnected
        grantedScopes
        auth {
          providerId
        }
        ...integrationServiceProviders_service @relay(mask: false)
        ...usePersistIntegrationSearchQueryMutation_service @relay(mask: false)
        ... on NotifierIntegrationService {
          notificationEvents
          notificationChannel {
            connectionId
            channelId
          }
        }
      }
      integrations {
        gcal {
          auth {
            id
            providerId
          }
        }
        gitlab {
          auth {
            isActive
            provider {
              id
            }
          }
        }
        linear {
          auth {
            isActive
          }
        }
        jiraServer {
          auth {
            isActive
          }
        }
        gmeet {
          isActive
        }
        zoom {
          isActive
        }
        atlassian {
          isActive
          accessToken
          scope
        }
        github {
          accessToken
          login
        }
      }
    }
  }
`

const mutation = graphql`
  mutation AddIntegrationMutation(
    $providerId: ID!
    $oauthCodeOrPat: ID
    $oauthVerifier: ID
    $teamId: ID
  ) {
    addIntegration(
      providerId: $providerId
      oauthCodeOrPat: $oauthCodeOrPat
      oauthVerifier: $oauthVerifier
      teamId: $teamId
    ) {
      ...AddIntegrationMutation_notification @relay(mask: false)
    }
  }
`

// What the service returned while disconnected (empty project lists, null APIs) stays in the store,
// so the service's records are marked stale and the next query that reads them fetches them again.
// TeamMemberIntegrations names each field after its service, except Jira's, which is atlassian.
// A login added from the viewer's own settings works on every team, so the whole store is stale
export const addIntegrationNotificationUpdater: SharedUpdater<
  AddIntegrationMutation_notification$data
> = (payload, {store}) => {
  const service = payload.getValue('service')
  const teamMember = payload.getLinkedRecord('teamMember')
  if (!teamMember) {
    store.invalidateStore()
    return
  }
  const integrationField = service === 'jira' ? 'atlassian' : service
  teamMember.getLinkedRecord('integrations').getLinkedRecord(integrationField)?.invalidateRecord()
  teamMember
    .getLinkedRecords('services')
    .find((integrationService) => integrationService.getValue('service') === service)
    ?.invalidateRecord()
}

const AddIntegrationMutation: StandardMutation<TAddIntegrationMutation> = (
  atmosphere,
  variables,
  {onError, onCompleted}
) => {
  return commitMutation<TAddIntegrationMutation>(atmosphere, {
    mutation,
    variables,
    updater: (store) => {
      const payload = store.getRootField('addIntegration')
      if (!payload) return
      addIntegrationNotificationUpdater(payload, {atmosphere, store})
    },
    onCompleted,
    onError
  })
}

export default AddIntegrationMutation
