import type {Editor} from '@tiptap/core'
import graphql from 'babel-plugin-relay/macro'
import {memo, useEffect, useRef, useState} from 'react'
import {useFragment} from 'react-relay'
import type {TaskCardContainer_task$key} from '~/__generated__/TaskCardContainer_task.graphql'
import type {AreaEnum, TaskStatusEnum} from '~/__generated__/UpdateTaskMutation.graphql'
import useClickAway from '~/hooks/useClickAway'
import useScrollIntoView from '~/hooks/useScrollIntoVIew'
import SetTaskHighlightMutation from '~/mutations/SetTaskHighlightMutation'
import {cn} from '~/ui/cn'
import useAtmosphere from '../../../../hooks/useAtmosphere'
import useTaskChildFocus from '../../../../hooks/useTaskChildFocus'
import TaskCard from '../../components/TaskCard/TaskCard'

interface Props {
  area: AreaEnum
  editor: Editor | null
  loadEditor: () => void
  readOnly: boolean
  className?: string
  isAgenda: boolean | undefined
  isDraggingOver: TaskStatusEnum | undefined
  task: TaskCardContainer_task$key
  clearIsCreatingNewTask?: () => void
  isViewerMeetingSection?: boolean
  meetingId?: string
  handleCardUpdate: () => void
}

const TaskCardContainer = memo((props: Props) => {
  const {
    editor,
    loadEditor,
    readOnly,
    className,
    isDraggingOver,
    task: taskRef,
    area,
    isAgenda,
    isViewerMeetingSection,
    meetingId,
    handleCardUpdate
  } = props
  const task = useFragment(
    graphql`
      fragment TaskCardContainer_task on Task @argumentDefinitions(meetingId: {type: "ID"}) {
        editors {
          userId
        }
        id
        ...TaskCard_task @arguments(meetingId: $meetingId)
      }
    `,
    taskRef
  )
  const {id: taskId} = task
  const atmosphere = useAtmosphere()
  const ref = useRef<HTMLDivElement>(null)
  const [isTaskHovered, setIsTaskHovered] = useState(false)

  const {useTaskChild, isTaskFocused, addTaskChild, removeTaskChild} = useTaskChildFocus(taskId)

  const isHighlighted = isTaskHovered || !!isDraggingOver
  useEffect(() => {
    if (!isViewerMeetingSection || !meetingId) return

    SetTaskHighlightMutation(atmosphere, {
      taskId,
      meetingId,
      isHighlighted
    })
  }, [isHighlighted])

  useScrollIntoView(ref, !!editor?.isEmpty)
  useClickAway(ref, () => setIsTaskHovered(false))
  return (
    <div
      tabIndex={-1}
      className={cn('outline-none', className)}
      onMouseEnter={() => setIsTaskHovered(true)}
      onMouseLeave={() => setIsTaskHovered(false)}
      onMouseOver={() => setIsTaskHovered(true)}
      onPointerEnter={loadEditor}
      onFocus={loadEditor}
      ref={ref}
    >
      <TaskCard
        area={area}
        editor={editor}
        readOnly={readOnly}
        handleCardUpdate={handleCardUpdate}
        isTaskFocused={isTaskFocused()}
        isTaskHovered={isTaskHovered}
        isAgenda={!!isAgenda}
        isDraggingOver={isDraggingOver}
        task={task}
        useTaskChild={useTaskChild}
        addTaskChild={addTaskChild}
        removeTaskChild={removeTaskChild}
      />
    </div>
  )
})

export default TaskCardContainer
