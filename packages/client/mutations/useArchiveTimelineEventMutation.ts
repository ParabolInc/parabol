import graphql from 'babel-plugin-relay/macro'
import {type UseMutationConfig, useMutation} from 'react-relay'
import type {RecordSourceSelectorProxy} from 'relay-runtime'
import type {useArchiveTimelineEventMutation as TUseArchiveTimelineEventMutation} from '../__generated__/useArchiveTimelineEventMutation.graphql'
import useAtmosphere from '../hooks/useAtmosphere'
import handleRemoveTimelineEvent from './handlers/handleRemoveTimelineEvent'
import {snackOnError} from './handlers/snackOnError'

const mutation = graphql`
  mutation useArchiveTimelineEventMutation($timelineEventId: ID!) {
    archiveTimelineEvent(timelineEventId: $timelineEventId) {
      ...ArchiveTimelineEventMutation_notification @relay(mask: false)
    }
  }
`

const useArchiveTimelineEventMutation = () => {
  const [commit, submitting] = useMutation<TUseArchiveTimelineEventMutation>(mutation)
  const atmosphere = useAtmosphere()
  const execute = (config: UseMutationConfig<TUseArchiveTimelineEventMutation>) => {
    const removeTimelineEvent = (store: RecordSourceSelectorProxy) => {
      handleRemoveTimelineEvent(config.variables.timelineEventId, store)
    }
    return commit({
      optimisticUpdater: removeTimelineEvent,
      updater: removeTimelineEvent,
      onError: snackOnError(atmosphere),
      ...config
    })
  }
  return [execute, submitting] as const
}

export default useArchiveTimelineEventMutation
