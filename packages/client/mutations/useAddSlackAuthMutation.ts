import graphql from 'babel-plugin-relay/macro'
import {type UseMutationConfig, useMutation} from 'react-relay'
import type {useAddSlackAuthMutation as TAddSlackAuthMutation} from '../__generated__/useAddSlackAuthMutation.graphql'
import useAtmosphere from '../hooks/useAtmosphere'
import getMutationError from '../utils/relay/getMutationError'
import {snackOnError} from './handlers/snackOnError'

const mutation = graphql`
  mutation useAddSlackAuthMutation($code: ID!, $teamId: ID) {
    addSlackAuth(code: $code, teamId: $teamId) {
      user {
        ...MyIntegrations_viewer
        ...MyNotifications_viewer
      }
    }
  }
`

type Handlers = {
  onSuccess?: () => void
}

const useAddSlackAuthMutation = () => {
  const [commit, submitting] = useMutation<TAddSlackAuthMutation>(mutation)
  const atmosphere = useAtmosphere()
  const showError = snackOnError(atmosphere, 'addSlackAuthError')
  const execute = (config: UseMutationConfig<TAddSlackAuthMutation>, handlers?: Handlers) => {
    return commit({
      onCompleted: (_res, errors) => {
        const error = errors?.[0]
        if (error) showError(error)
        else handlers?.onSuccess?.()
      },
      onError: (error) => showError(getMutationError(error)),
      ...config
    })
  }
  return [execute, submitting] as const
}

export default useAddSlackAuthMutation
