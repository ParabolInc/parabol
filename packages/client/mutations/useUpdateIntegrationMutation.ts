import graphql from 'babel-plugin-relay/macro'
import {type UseMutationConfig, useMutation} from 'react-relay'
import type {useUpdateIntegrationMutation as TUpdateIntegrationMutation} from '../__generated__/useUpdateIntegrationMutation.graphql'
import useAtmosphere from '../hooks/useAtmosphere'
import getMutationError from '../utils/relay/getMutationError'
import {snackOnError} from './handlers/snackOnError'

const mutation = graphql`
  mutation useUpdateIntegrationMutation(
    $integrationId: ID!
    $isDefault: Boolean
    $orgIds: [ID!]
    $teamIds: [ID!]
  ) {
    updateIntegration(
      integrationId: $integrationId
      isDefault: $isDefault
      orgIds: $orgIds
      teamIds: $teamIds
    ) {
      user {
        ...MyIntegrations_viewer
      }
    }
  }
`

type Handlers = {
  onSuccess?: () => void
}

const useUpdateIntegrationMutation = () => {
  const [commit, submitting] = useMutation<TUpdateIntegrationMutation>(mutation)
  const atmosphere = useAtmosphere()
  const showError = snackOnError(atmosphere, 'updateIntegrationError')
  const execute = (config: UseMutationConfig<TUpdateIntegrationMutation>, handlers?: Handlers) => {
    return commit({
      onCompleted: (_res, errors) => {
        const error = errors?.[0]
        if (error) showError(error)
        else handlers?.onSuccess?.()
      },
      onError: (error) => showError(getMutationError(error)),
      // which login a team uses may have changed, so what the store holds about each team's integrations is stale
      updater: (store) => store.invalidateStore(),
      ...config
    })
  }
  return [execute, submitting] as const
}

export default useUpdateIntegrationMutation
