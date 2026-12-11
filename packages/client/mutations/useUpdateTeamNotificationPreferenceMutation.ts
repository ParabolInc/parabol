import graphql from 'babel-plugin-relay/macro'
import {type UseMutationConfig, useMutation} from 'react-relay'
import type {useUpdateTeamNotificationPreferenceMutation as TUpdateTeamNotificationPreferenceMutation} from '../__generated__/useUpdateTeamNotificationPreferenceMutation.graphql'
import useAtmosphere from '../hooks/useAtmosphere'
import getMutationError from '../utils/relay/getMutationError'
import {snackOnError} from './handlers/snackOnError'

const mutation = graphql`
  mutation useUpdateTeamNotificationPreferenceMutation(
    $teamId: ID!
    $isMuted: Boolean
    $followsAllTeams: Boolean
  ) {
    updateTeamNotificationPreference(
      teamId: $teamId
      isMuted: $isMuted
      followsAllTeams: $followsAllTeams
    ) {
      user {
        ...MyNotifications_viewer
      }
    }
  }
`

type Handlers = {
  onSuccess?: () => void
  onFailure?: () => void
}

const useUpdateTeamNotificationPreferenceMutation = () => {
  const [commit, submitting] = useMutation<TUpdateTeamNotificationPreferenceMutation>(mutation)
  const atmosphere = useAtmosphere()
  const showError = snackOnError(atmosphere, 'updateTeamNotificationPreferenceError')
  const execute = (
    config: UseMutationConfig<TUpdateTeamNotificationPreferenceMutation>,
    handlers?: Handlers
  ) => {
    const fail = (error: {message: string}) => {
      showError(error)
      handlers?.onFailure?.()
    }
    return commit({
      onCompleted: (_res, errors) => {
        const error = errors?.[0]
        if (error) fail(error)
        else handlers?.onSuccess?.()
      },
      onError: (error) => fail(getMutationError(error)),
      ...config
    })
  }
  return [execute, submitting] as const
}

export default useUpdateTeamNotificationPreferenceMutation
