import graphql from 'babel-plugin-relay/macro'
import {type UseMutationConfig, useMutation} from 'react-relay'
import type {useRestoreCheckInRoundMutation as TRestoreCheckInRoundMutation} from '../__generated__/useRestoreCheckInRoundMutation.graphql'
import useAtmosphere from '../hooks/useAtmosphere'
import {snackOnError} from './handlers/snackOnError'

graphql`
  fragment useRestoreCheckInRoundMutation_meeting on RestoreCheckInRoundPayload {
    meeting {
      id
      phases {
        id
        stages {
          id
          isComplete
        }
        ... on CheckInPhase {
          checkInQuestion
          clearedTurnCount
        }
      }
    }
  }
`

const mutation = graphql`
  mutation useRestoreCheckInRoundMutation($meetingId: ID!) {
    restoreCheckInRound(meetingId: $meetingId) {
      ...useRestoreCheckInRoundMutation_meeting @relay(mask: false)
    }
  }
`

const useRestoreCheckInRoundMutation = () => {
  const [commit, submitting] = useMutation<TRestoreCheckInRoundMutation>(mutation)
  const atmosphere = useAtmosphere()
  const execute = (config: UseMutationConfig<TRestoreCheckInRoundMutation>) => {
    return commit({onError: snackOnError(atmosphere, 'restoreCheckInRoundError'), ...config})
  }
  return [execute, submitting] as const
}

export default useRestoreCheckInRoundMutation
