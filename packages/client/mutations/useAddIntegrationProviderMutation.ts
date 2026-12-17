import graphql from 'babel-plugin-relay/macro'
import {type UseMutationConfig, useMutation} from 'react-relay'
import type {useAddIntegrationProviderMutation as TAddIntegrationProviderMutation} from '../__generated__/useAddIntegrationProviderMutation.graphql'
import useAtmosphere from '../hooks/useAtmosphere'
import {snackOnError} from './handlers/snackOnError'

const mutation = graphql`
  mutation useAddIntegrationProviderMutation($input: AddIntegrationProviderInput!) {
    addIntegrationProvider(input: $input) {
      orgIntegrationProviders {
        id
        ...MattermostProvider_orgIntegrationProviders @relay(mask: false)
      }
    }
  }
`

const useAddIntegrationProviderMutation = () => {
  const [commit, submitting] = useMutation<TAddIntegrationProviderMutation>(mutation)
  const atmosphere = useAtmosphere()
  const execute = (config: UseMutationConfig<TAddIntegrationProviderMutation>) => {
    return commit({
      onError: snackOnError(atmosphere, 'addIntegrationProviderError'),
      ...config
    })
  }
  return [execute, submitting] as const
}

export default useAddIntegrationProviderMutation
