import graphql from 'babel-plugin-relay/macro'
import {useEffect} from 'react'
import {useFragment} from 'react-relay'
import type {AreaEnum, TaskStatusEnum} from '~/__generated__/UpdateTaskMutation.graphql'
import useEventCallback from '~/hooks/useEventCallback'
import type {NullableTask_task$key} from '../../__generated__/NullableTask_task.graphql'
import useAtmosphere from '../../hooks/useAtmosphere'
import useTaskChildFocus from '../../hooks/useTaskChildFocus'
import {useTipTapTaskEditor} from '../../hooks/useTipTapTaskEditor'
import TaskCardContainer from '../../modules/taskCard/containers/TaskCard/TaskCardContainer'
import DeleteTaskMutation from '../../mutations/DeleteTaskMutation'
import UpdateTaskMutation from '../../mutations/UpdateTaskMutation'
import {isEqualWhenSerialized} from '../../shared/isEqualWhenSerialized'
import isTaskArchived from '../../utils/isTaskArchived'
import isTempId from '../../utils/relay/isTempId'
import NullCard from '../NullCard/NullCard'

interface Props {
  area: AreaEnum
  className?: string
  isAgenda?: boolean
  isDraggingOver?: TaskStatusEnum
  task: NullableTask_task$key
  isViewerMeetingSection?: boolean
  meetingId?: string
  showStatusLabel?: boolean
  onDelete?: () => void
}

const NullableTask = (props: Props) => {
  const {
    area,
    className,
    isAgenda,
    isDraggingOver,
    task: taskRef,
    isViewerMeetingSection,
    meetingId,
    showStatusLabel,
    onDelete
  } = props
  const task = useFragment(
    graphql`
      # from this place upward the tree, the task components are also used outside of meetings, thus we default to null here
      fragment NullableTask_task on Task
      @argumentDefinitions(meetingId: {type: "ID", defaultValue: null}) {
        id
        content
        createdBy
        sortOrder
        createdByUser {
          preferredName
        }
        taskService
        status
        teamId
        tags
        ...TaskCardContainer_task @arguments(meetingId: $meetingId)
      }
    `,
    taskRef
  )
  const {content, createdBy, createdByUser, taskService, teamId, id: taskId, tags} = task
  const isIntegration = !!taskService
  const {preferredName} = createdByUser
  const atmosphere = useAtmosphere()
  const isArchived = isTaskArchived(tags)
  const readOnly = isTempId(taskId) || isArchived || isIntegration

  const {isTaskFocused} = useTaskChildFocus(taskId)

  const handleCardUpdate = useEventCallback(() => {
    if (!editor || readOnly) return
    const isFocused = isTaskFocused()
    if (editor.isEmpty && !isFocused) {
      onDelete?.()
      DeleteTaskMutation(atmosphere, {taskId})
      return
    }
    const nextContentJSON = editor.getJSON()
    if (isEqualWhenSerialized(JSON.parse(content), nextContentJSON)) return
    const updatedTask = {
      id: taskId,
      content: JSON.stringify(nextContentJSON)
    }
    UpdateTaskMutation(atmosphere, {updatedTask, area}, {})
  })

  const onModEnter = useEventCallback(() => {
    handleCardUpdate()
    editor?.commands.blur()
  })

  const {editor} = useTipTapTaskEditor(content, {
    atmosphere,
    teamId,
    readOnly,
    onModEnter: onModEnter,
    onUploadSettled: handleCardUpdate
  })

  useEffect(() => {
    if (!editor) return
    let isEdited = false
    const markEdited = () => {
      isEdited = true
    }
    editor.on('update', markEdited)
    // a card unmounts without a blur to save it when it's dragged or scrolled away, so keep what was typed
    return () => {
      editor.off('update', markEdited)
      if (isEdited && !editor.isEmpty) handleCardUpdate()
    }
  }, [editor])

  const showTask = editor && (!editor.isEmpty || createdBy === atmosphere.viewerId || isIntegration)
  return showTask ? (
    <TaskCardContainer
      area={area}
      className={className}
      editor={editor}
      isDraggingOver={isDraggingOver}
      isAgenda={isAgenda}
      task={task}
      isViewerMeetingSection={isViewerMeetingSection}
      meetingId={meetingId}
      handleCardUpdate={handleCardUpdate}
      showStatusLabel={showStatusLabel}
    />
  ) : (
    <NullCard className={className} preferredName={preferredName} />
  )
}

export default NullableTask
