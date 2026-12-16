import graphql from 'babel-plugin-relay/macro'
import {type UseMutationConfig, useMutation} from 'react-relay'
import type {useRequestToJoinDomainMutation as TUseRequestToJoinDomainMutation} from '../__generated__/useRequestToJoinDomainMutation.graphql'
import useAtmosphere from '../hooks/useAtmosphere'
import {snackOnError} from './handlers/snackOnError'

const mutation = graphql`
  mutation useRequestToJoinDomainMutation {
    requestToJoinDomain {
      success
    }
  }
`

const useRequestToJoinDomainMutation = () => {
  const [commit, submitting] = useMutation<TUseRequestToJoinDomainMutation>(mutation)
  const atmosphere = useAtmosphere()
  const execute = (config: UseMutationConfig<TUseRequestToJoinDomainMutation>) =>
    commit({
      onError: snackOnError(atmosphere, 'requestToJoinDomainError'),
      ...config
    })
  return [execute, submitting] as const
}

export default useRequestToJoinDomainMutation
