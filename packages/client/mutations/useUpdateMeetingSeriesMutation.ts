import graphql from 'babel-plugin-relay/macro'
import {type UseMutationConfig, useMutation} from 'react-relay'
import type {useUpdateMeetingSeriesMutation as TUpdateMeetingSeriesMutation} from '../__generated__/useUpdateMeetingSeriesMutation.graphql'

const mutation = graphql`
  mutation useUpdateMeetingSeriesMutation($meetingSeriesId: ID!, $rrule: RRule) {
    updateMeetingSeries(meetingSeriesId: $meetingSeriesId, rrule: $rrule) {
      ...UpdateMeetingSeriesMutation_series @relay(mask: false)
    }
  }
`

const useUpdateMeetingSeriesMutation = () => {
  const [commit, submitting] = useMutation<TUpdateMeetingSeriesMutation>(mutation)
  const execute = (config: UseMutationConfig<TUpdateMeetingSeriesMutation>) => commit({...config})
  return [execute, submitting] as const
}

export default useUpdateMeetingSeriesMutation
