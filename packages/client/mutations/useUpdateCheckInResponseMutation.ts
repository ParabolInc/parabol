import graphql from 'babel-plugin-relay/macro'
import {type UseMutationConfig, useMutation} from 'react-relay'
import type {useUpdateCheckInResponseMutation as TUpdateCheckInResponseMutation} from '../__generated__/useUpdateCheckInResponseMutation.graphql'
import useAtmosphere from '../hooks/useAtmosphere'
import {snackOnError} from './handlers/snackOnError'

graphql`
  fragment useUpdateCheckInResponseMutation_response on CheckInResponse {
    id
    userId
    text
    notes
    spectrumPosition
    spectrumStartLabel
    spectrumEndLabel
    gif {
      id
      url
      width
      height
      search
    }
    updatedAt
  }
`

graphql`
  fragment useUpdateCheckInResponseMutation_stage on UpdateCheckInResponsePayload {
    stage {
      id
      hasResponse
      response {
        ...useUpdateCheckInResponseMutation_response @relay(mask: false)
      }
    }
  }
`

const mutation = graphql`
  mutation useUpdateCheckInResponseMutation($meetingId: ID!, $response: CheckInResponseInput!) {
    updateCheckInResponse(meetingId: $meetingId, response: $response) {
      ...useUpdateCheckInResponseMutation_stage @relay(mask: false)
    }
  }
`

const useUpdateCheckInResponseMutation = () => {
  const [commit, submitting] = useMutation<TUpdateCheckInResponseMutation>(mutation)
  const atmosphere = useAtmosphere()
  const execute = (config: UseMutationConfig<TUpdateCheckInResponseMutation>) => {
    return commit({onError: snackOnError(atmosphere, 'updateCheckInResponseError'), ...config})
  }
  return [execute, submitting] as const
}

export default useUpdateCheckInResponseMutation
