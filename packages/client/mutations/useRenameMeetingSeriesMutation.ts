import graphql from 'babel-plugin-relay/macro'
import {type UseMutationConfig, useMutation} from 'react-relay'
import type {useRenameMeetingSeriesMutation as TRenameMeetingSeriesMutation} from '../__generated__/useRenameMeetingSeriesMutation.graphql'

// Leaves the rule out of the operation altogether, since a rule sent as null cancels the series
const mutation = graphql`
  mutation useRenameMeetingSeriesMutation($meetingSeriesId: ID!, $name: String!) {
    updateMeetingSeries(meetingSeriesId: $meetingSeriesId, name: $name) {
      ...UpdateMeetingSeriesMutation_series @relay(mask: false)
    }
  }
`

const useRenameMeetingSeriesMutation = () => {
  const [commit, submitting] = useMutation<TRenameMeetingSeriesMutation>(mutation)
  const execute = (config: UseMutationConfig<TRenameMeetingSeriesMutation>) => commit({...config})
  return [execute, submitting] as const
}

export default useRenameMeetingSeriesMutation
