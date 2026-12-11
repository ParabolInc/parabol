import graphql from 'babel-plugin-relay/macro'
import {type UseMutationConfig, useMutation} from 'react-relay'
import type {useRemoveIntegrationMutation as TRemoveIntegrationMutation} from '../__generated__/useRemoveIntegrationMutation.graphql'
import useAtmosphere from '../hooks/useAtmosphere'
import getMutationError from '../utils/relay/getMutationError'
import {snackOnError} from './handlers/snackOnError'

const mutation = graphql`
  mutation useRemoveIntegrationMutation($integrationId: ID!) {
    removeIntegration(integrationId: $integrationId) {
      user {
        ...MyIntegrations_viewer
      }
    }
  }
`

type Handlers = {
  onSuccess?: () => void
}

const useRemoveIntegrationMutation = () => {
  const [commit, submitting] = useMutation<TRemoveIntegrationMutation>(mutation)
  const atmosphere = useAtmosphere()
  const showError = snackOnError(atmosphere, 'removeIntegrationError')
  const execute = (config: UseMutationConfig<TRemoveIntegrationMutation>, handlers?: Handlers) => {
    return commit({
      onCompleted: (_res, errors) => {
        const error = errors?.[0]
        if (error) showError(error)
        else handlers?.onSuccess?.()
      },
      onError: (error) => showError(getMutationError(error)),
      // a login works on every team, so what the store holds about each team's integrations is stale
      updater: (store) => store.invalidateStore(),
      ...config
    })
  }
  return [execute, submitting] as const
}

export default useRemoveIntegrationMutation
