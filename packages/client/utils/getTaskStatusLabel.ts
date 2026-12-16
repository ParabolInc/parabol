import type {TaskStatusEnum} from '~/__generated__/UpdateTaskMutation.graphql'
import {TaskStatus} from '../types/constEnums'
import isTaskArchived from './isTaskArchived'
import isTaskPrivate from './isTaskPrivate'
import {taskStatusLabels} from './taskStatus'

const getTaskStatusLabel = (status: TaskStatusEnum, tags: readonly string[]) =>
  [
    taskStatusLabels[status],
    isTaskPrivate(tags) && taskStatusLabels[TaskStatus.PRIVATE],
    isTaskArchived(tags) && taskStatusLabels[TaskStatus.ARCHIVED]
  ]
    .filter(Boolean)
    .join(' · ')

export default getTaskStatusLabel
