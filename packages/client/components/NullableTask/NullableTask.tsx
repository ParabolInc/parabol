import type {DraggableProvided, DraggableStateSnapshot} from '@hello-pangea/dnd'
import type {Editor, JSONContent} from '@tiptap/react'
import graphql from 'babel-plugin-relay/macro'
import {useMemo, useState} from 'react'
import {useFragment} from 'react-relay'
import type {AreaEnum, TaskStatusEnum} from '~/__generated__/UpdateTaskMutation.graphql'
import useEventCallback from '~/hooks/useEventCallback'
import type {NullableTask_task$key} from '../../__generated__/NullableTask_task.graphql'
import DraggableTaskWrapper from '../../containers/TaskCard/DraggableTaskWrapper'
import useAtmosphere from '../../hooks/useAtmosphere'
import useMediaQuery from '../../hooks/useMediaQuery'
import useTaskChildFocus from '../../hooks/useTaskChildFocus'
import TaskCardContainer from '../../modules/taskCard/containers/TaskCard/TaskCardContainer'
import DeleteTaskMutation from '../../mutations/DeleteTaskMutation'
import UpdateTaskMutation from '../../mutations/UpdateTaskMutation'
import {isEqualWhenSerialized} from '../../shared/isEqualWhenSerialized'
import isEmptyTipTapDoc from '../../shared/tiptap/isEmptyTipTapDoc'
import isTaskArchived from '../../utils/isTaskArchived'
import isTempId from '../../utils/relay/isTempId'
import NullCard from '../NullCard/NullCard'
import TaskEditorLoader from './TaskEditorLoader'

// The editor draws these with node views, which static markup can't match
const NODE_VIEW_TYPES = ['imageBlock', 'fileBlock', 'fileUpload', 'taskItem']
const hasNodeView = (node: JSONContent): boolean =>
  NODE_VIEW_TYPES.includes(node.type ?? '') || !!node.content?.some(hasNodeView)

type Props = {
  area: AreaEnum
  className?: string
  isAgenda?: boolean
  task: NullableTask_task$key
  isViewerMeetingSection?: boolean
  meetingId?: string
} & (
  | {
      isDraggable?: false | undefined
      draggableIndex?: undefined
    }
  | {
      isDraggable: true
      draggableIndex: number
    }
)

const NullableTask = (props: Props) => {
  const {
    area,
    className,
    isAgenda,
    task: taskRef,
    isViewerMeetingSection,
    meetingId,
    isDraggable,
    draggableIndex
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
  const [editor, setEditor] = useState<Editor | null>(null)
  const [isEditorRequested, setIsEditorRequested] = useState(false)
  const loadEditor = useEventCallback(() => setIsEditorRequested(true))
  const {isEmpty, canBeStatic} = useMemo(() => {
    const contentJSON = JSON.parse(content) as JSONContent
    const isEmpty = isEmptyTipTapDoc(contentJSON)
    // an empty card takes focus & shows the editor's placeholder
    return {isEmpty, canBeStatic: !isEmpty && !hasNodeView(contentJSON)}
  }, [content])
  // a finger can't hover a card to load its editor before a tap, & swapping it in mid-tap cancels the tap
  const hasTouchscreen = useMediaQuery('(any-pointer: coarse)')
  const isEditorNeeded = isEditorRequested || hasTouchscreen || !canBeStatic

  const {isTaskFocused} = useTaskChildFocus(taskId)

  const handleCardUpdate = useEventCallback(() => {
    if (!editor || readOnly) return
    const isFocused = isTaskFocused()
    if (editor.isEmpty && !isFocused) {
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

  const showTask = !isEmpty || createdBy === atmosphere.viewerId || isIntegration
  const renderTask = (_dragProvided?: DraggableProvided, dragSnapshot?: DraggableStateSnapshot) =>
    showTask ? (
      <TaskCardContainer
        area={area}
        className={className}
        editor={editor}
        loadEditor={loadEditor}
        readOnly={readOnly}
        isDraggingOver={dragSnapshot?.draggingOver as TaskStatusEnum}
        isAgenda={isAgenda}
        task={task}
        isViewerMeetingSection={isViewerMeetingSection}
        meetingId={meetingId}
        handleCardUpdate={handleCardUpdate}
      />
    ) : (
      <NullCard className={className} preferredName={preferredName} />
    )
  return (
    <>
      {isEditorNeeded && (
        <TaskEditorLoader
          content={content}
          teamId={teamId}
          readOnly={readOnly}
          onModEnter={onModEnter}
          onUploadSettled={handleCardUpdate}
          onEditorChange={setEditor}
        />
      )}
      {isDraggable ? (
        <DraggableTaskWrapper draggableId={taskId} index={draggableIndex}>
          {renderTask}
        </DraggableTaskWrapper>
      ) : (
        renderTask()
      )}
    </>
  )
}

export default NullableTask
