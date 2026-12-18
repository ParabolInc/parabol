import graphql from 'babel-plugin-relay/macro'
import {type UseMutationConfig, useMutation} from 'react-relay'
import type {useUpdateIcebreakerResponseMutation as TUpdateIcebreakerResponseMutation} from '../__generated__/useUpdateIcebreakerResponseMutation.graphql'
import useAtmosphere from '../hooks/useAtmosphere'
import {snackOnError} from './handlers/snackOnError'

graphql`
  fragment useUpdateIcebreakerResponseMutation_response on IcebreakerResponse {
    id
    userId
    text
    spectrumPosition
    gif {
      url
      width
      height
    }
    updatedAt
  }
`

graphql`
  fragment useUpdateIcebreakerResponseMutation_stage on UpdateIcebreakerResponsePayload {
    stage {
      id
      hasResponse
      response {
        ...useUpdateIcebreakerResponseMutation_response @relay(mask: false)
      }
    }
  }
`

const mutation = graphql`
  mutation useUpdateIcebreakerResponseMutation(
    $meetingId: ID!
    $roundId: ID!
    $response: IcebreakerResponseInput!
  ) {
    updateIcebreakerResponse(meetingId: $meetingId, roundId: $roundId, response: $response) {
      ...useUpdateIcebreakerResponseMutation_stage @relay(mask: false)
    }
  }
`

const useUpdateIcebreakerResponseMutation = () => {
  const [commit, submitting] = useMutation<TUpdateIcebreakerResponseMutation>(mutation)
  const atmosphere = useAtmosphere()
  const execute = (config: UseMutationConfig<TUpdateIcebreakerResponseMutation>) => {
    return commit({onError: snackOnError(atmosphere, 'updateIcebreakerResponseError'), ...config})
  }
  return [execute, submitting] as const
}

export default useUpdateIcebreakerResponseMutation
