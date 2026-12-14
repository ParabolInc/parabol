import graphql from 'babel-plugin-relay/macro'
import {type UseMutationConfig, useMutation} from 'react-relay'
import type {useRemoveSlackAuthMutation as TRemoveSlackAuthMutation} from '../__generated__/useRemoveSlackAuthMutation.graphql'
import useAtmosphere from '../hooks/useAtmosphere'
import getMutationError from '../utils/relay/getMutationError'
import {snackOnError} from './handlers/snackOnError'

const mutation = graphql`
  mutation useRemoveSlackAuthMutation($slackTeamId: ID!) {
    removeSlackAuth(slackTeamId: $slackTeamId) {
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

const useRemoveSlackAuthMutation = () => {
  const [commit, submitting] = useMutation<TRemoveSlackAuthMutation>(mutation)
  const atmosphere = useAtmosphere()
  const showError = snackOnError(atmosphere, 'removeSlackAuthError')
  const execute = (config: UseMutationConfig<TRemoveSlackAuthMutation>, handlers?: Handlers) => {
    return commit({
      onCompleted: (_res, errors) => {
        const error = errors?.[0]
        if (error) showError(error)
        else handlers?.onSuccess?.()
      },
      onError: (error) => showError(getMutationError(error)),
      // each team's Slack state, read in meetings, no longer matches
      updater: (store) => store.invalidateStore(),
      ...config
    })
  }
  return [execute, submitting] as const
}

export default useRemoveSlackAuthMutation
