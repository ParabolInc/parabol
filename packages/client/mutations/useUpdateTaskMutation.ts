import graphql from 'babel-plugin-relay/macro'
import {type UseMutationConfig, useMutation} from 'react-relay'
import type {useUpdateTaskMutation as TUseUpdateTaskMutation} from '../__generated__/useUpdateTaskMutation.graphql'
import useAtmosphere from '../hooks/useAtmosphere'
import {snackOnError} from './handlers/snackOnError'
import {updateTaskTaskUpdater} from './UpdateTaskMutation'

const mutation = graphql`
  mutation useUpdateTaskMutation($updatedTask: UpdateTaskInput!, $area: AreaEnum) {
    updateTask(updatedTask: $updatedTask, area: $area) {
      ...UpdateTaskMutation_task @relay(mask: false)
    }
  }
`

const useUpdateTaskMutation = () => {
  const [commit, submitting] = useMutation<TUseUpdateTaskMutation>(mutation)
  const atmosphere = useAtmosphere()
  const execute = (config: UseMutationConfig<TUseUpdateTaskMutation>) => {
    const {id: taskId, status} = config.variables.updatedTask
    return commit({
      optimisticUpdater: (store) => {
        if (!status) return
        store.get(taskId)?.setValue(status, 'status')
      },
      updater: (store) => {
        const payload = store.getRootField('updateTask')
        if (!payload) return
        updateTaskTaskUpdater(payload, {atmosphere, store})
      },
      onError: snackOnError(atmosphere, 'updateTaskError'),
      ...config
    })
  }
  return [execute, submitting] as const
}

export default useUpdateTaskMutation
