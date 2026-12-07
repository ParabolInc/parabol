import {defaultRangeExtractor, useVirtualizer} from '@tanstack/react-virtual'
import graphql from 'babel-plugin-relay/macro'
import {memo, useRef} from 'react'
import {useFragment} from 'react-relay'
import type {TaskColumnInner_tasks$key} from '~/__generated__/TaskColumnInner_tasks.graphql'
import type {AreaEnum, TaskStatusEnum} from '~/__generated__/UpdateTaskMutation.graphql'
import NullableTask from '../../../../components/NullableTask/NullableTask'
import DraggableTaskWrapper from '../../../../containers/TaskCard/DraggableTaskWrapper'

const ESTIMATED_CARD_HEIGHT = 140

interface Props {
  area: AreaEnum
  tasks: TaskColumnInner_tasks$key
  isViewerMeetingSection?: boolean
  meetingId?: string
  hasDropSpace: boolean
}

const TaskColumnInner = memo((props: Props) => {
  const {area, tasks: tasksRef, isViewerMeetingSection, meetingId, hasDropSpace} = props
  const tasks = useFragment(
    graphql`
      fragment TaskColumnInner_tasks on Task
      @relay(plural: true)
      @argumentDefinitions(meetingId: {type: "ID"}) {
        ...NullableTask_task @arguments(meetingId: $meetingId)
        id
      }
    `,
    tasksRef
  )
  const listRef = useRef<HTMLDivElement>(null)
  const focusedTaskIdRef = useRef<string | null>(null)
  const virtualizer = useVirtualizer({
    // a drag adds no placeholder to a virtual list, so the list makes room for the card itself
    count: tasks.length + (hasDropSpace ? 1 : 0),
    getScrollElement: () => listRef.current?.parentElement ?? null,
    estimateSize: () => ESTIMATED_CARD_HEIGHT,
    // a card can be a fraction of a pixel tall, and rounding it would shift every card below
    measureElement: (element) => element.getBoundingClientRect().height,
    getItemKey: (index) => tasks[index]?.id ?? index,
    overscan: 2,
    // a new task lands on top & takes focus, and a focused task may hold edits, so both stay mounted
    rangeExtractor: (range) => {
      const focusedIndex = tasks.findIndex(({id}) => id === focusedTaskIdRef.current)
      const indexes = new Set([0, focusedIndex, ...defaultRangeExtractor(range)])
      return [...indexes].filter((index) => index >= 0 && index < range.count).sort((a, b) => a - b)
    }
  })
  return (
    <div
      ref={listRef}
      className='relative'
      style={{height: virtualizer.getTotalSize()}}
      onFocus={(e) => {
        const index = (e.target as HTMLElement).closest<HTMLElement>('[data-index]')?.dataset.index
        if (index !== undefined) focusedTaskIdRef.current = tasks[Number(index)]?.id ?? null
      }}
    >
      {virtualizer.getVirtualItems().map(({index, start}) => {
        const task = tasks[index]
        if (!task) return null
        return (
          <DraggableTaskWrapper
            key={task.id}
            draggableId={task.id}
            index={index}
            className='absolute inset-x-0'
            style={{top: start}}
            measureRef={virtualizer.measureElement}
          >
            {(dragSnapshot) => (
              <NullableTask
                area={area}
                task={task}
                isDraggingOver={dragSnapshot.draggingOver as TaskStatusEnum}
                isViewerMeetingSection={isViewerMeetingSection}
                meetingId={meetingId}
              />
            )}
          </DraggableTaskWrapper>
        )
      })}
    </div>
  )
})

export default TaskColumnInner
