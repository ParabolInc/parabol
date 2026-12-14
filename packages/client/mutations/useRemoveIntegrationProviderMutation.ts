import graphql from 'babel-plugin-relay/macro'
import {type UseMutationConfig, useMutation} from 'react-relay'
import type {useRemoveIntegrationProviderMutation as TRemoveIntegrationProviderMutation} from '../__generated__/useRemoveIntegrationProviderMutation.graphql'
import useAtmosphere from '../hooks/useAtmosphere'
import getMutationError from '../utils/relay/getMutationError'
import {snackOnError} from './handlers/snackOnError'

const mutation = graphql`
  mutation useRemoveIntegrationProviderMutation($providerId: ID!) {
    removeIntegrationProvider(providerId: $providerId) {
      providerId
      teamMemberIntegrations {
        mattermost {
          isActive
        }
        msTeams {
          isActive
        }
      }
    }
  }
`

type Handlers = {
  onSuccess?: () => void
}

const useRemoveIntegrationProviderMutation = () => {
  const [commit, submitting] = useMutation<TRemoveIntegrationProviderMutation>(mutation)
  const atmosphere = useAtmosphere()
  const showError = snackOnError(atmosphere, 'removeIntegrationProviderError')
  const execute = (
    config: UseMutationConfig<TRemoveIntegrationProviderMutation>,
    handlers?: Handlers
  ) => {
    return commit({
      onCompleted: (_res, errors) => {
        const error = errors?.[0]
        if (error) showError(error)
        else handlers?.onSuccess?.()
      },
      onError: (error) => showError(getMutationError(error)),
      updater: (store, data) => {
        const providerId = data?.removeIntegrationProvider.providerId
        const settings = store
          .getRoot()
          .getLinkedRecord('viewer')
          ?.getLinkedRecord('notificationSettings')
        const connections = settings?.getLinkedRecords('connections')
        if (settings && connections && providerId) {
          settings.setLinkedRecords(
            connections.filter(
              (connection) => connection?.getLinkedRecord('provider')?.getDataID() !== providerId
            ),
            'connections'
          )
        }
        // the channels it posted to are gone from every team's notification settings
        store.invalidateStore()
      },
      ...config
    })
  }
  return [execute, submitting] as const
}

export default useRemoveIntegrationProviderMutation
