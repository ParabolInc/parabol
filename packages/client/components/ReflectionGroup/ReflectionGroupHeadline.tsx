import graphql from 'babel-plugin-relay/macro'
import {motion, useReducedMotion} from 'motion/react'
import {forwardRef, type Ref, useLayoutEffect, useRef, useState} from 'react'
import {useFragment} from 'react-relay'
import type {ReflectionGroupHeadline_meeting$key} from '../../__generated__/ReflectionGroupHeadline_meeting.graphql'
import type {ReflectionGroupHeadline_reflectionGroup$key} from '../../__generated__/ReflectionGroupHeadline_reflectionGroup.graphql'
import {Times} from '../../types/constEnums'
import {cn} from '../../ui/cn'
import {VOTE} from '../../utils/constants'
import ReflectionGroupTitleEditor from './ReflectionGroupTitleEditor'

interface Props {
  meeting: ReflectionGroupHeadline_meeting$key
  reflectionGroup: ReflectionGroupHeadline_reflectionGroup$key
  isDropTarget: boolean
  isHidden: boolean
  isTitlePending: boolean
  onLineCountChange: (lineCount: number) => void
}

const ReflectionGroupHeadline = forwardRef((props: Props, ref: Ref<HTMLDivElement>) => {
  const {
    meeting: meetingRef,
    reflectionGroup: reflectionGroupRef,
    isDropTarget,
    isHidden,
    isTitlePending,
    onLineCountChange
  } = props
  const meeting = useFragment(
    graphql`
      fragment ReflectionGroupHeadline_meeting on RetrospectiveMeeting {
        ...ReflectionGroupTitleEditor_meeting
        localPhase {
          phaseType
        }
        localStage {
          isComplete
        }
      }
    `,
    meetingRef
  )
  const reflectionGroup = useFragment(
    graphql`
      fragment ReflectionGroupHeadline_reflectionGroup on RetroReflectionGroup {
        ...ReflectionGroupTitleEditor_reflectionGroup
      }
    `,
    reflectionGroupRef
  )
  const isReducedMotion = useReducedMotion()
  const contentRef = useRef<HTMLDivElement>(null)
  const [contentHeight, setContentHeight] = useState<number | null>(null)
  useLayoutEffect(() => {
    const contentEl = contentRef.current
    if (!contentEl) return
    const observer = new ResizeObserver(() => setContentHeight(contentEl.offsetHeight))
    observer.observe(contentEl)
    return () => observer.disconnect()
  }, [])
  const {localPhase, localStage} = meeting
  const {phaseType} = localPhase
  const canEdit = (phaseType === 'group' || phaseType === 'vote') && !localStage.isComplete
  return (
    <motion.div
      ref={ref}
      className={cn(
        'overflow-hidden rounded-t-card shadow-[inset_0_-1px_0_var(--color-hairline)] transition-colors duration-200',
        isDropTarget && 'bg-callout-info-fill',
        isHidden && 'opacity-0'
      )}
      initial={isReducedMotion ? false : {height: 0}}
      animate={{height: contentHeight ?? 'auto'}}
      exit={isReducedMotion ? undefined : {height: 0}}
      transition={{
        duration: isReducedMotion ? 0 : Times.REFLECTION_GROUP_RESIZE_DURATION / 1000,
        ease: 'easeInOut'
      }}
    >
      <div
        ref={contentRef}
        className={cn(
          'flex py-2.5 pr-3 pl-4',
          // The card count hangs 9px above this section's bottom edge, so this keeps it clear of the votes
          phaseType === VOTE && 'min-h-11'
        )}
      >
        <ReflectionGroupTitleEditor
          isExpanded={false}
          isPending={isTitlePending}
          meeting={meeting}
          reflectionGroup={reflectionGroup}
          readOnly={!canEdit || isDropTarget}
          onLineCountChange={onLineCountChange}
        />
      </div>
    </motion.div>
  )
})

export default ReflectionGroupHeadline
