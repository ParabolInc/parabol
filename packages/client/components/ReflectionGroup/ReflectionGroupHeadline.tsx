import graphql from 'babel-plugin-relay/macro'
import {motion, useReducedMotion} from 'motion/react'
import {forwardRef, type Ref} from 'react'
import {useFragment} from 'react-relay'
import type {ReflectionGroupHeadline_meeting$key} from '../../__generated__/ReflectionGroupHeadline_meeting.graphql'
import type {ReflectionGroupHeadline_reflectionGroup$key} from '../../__generated__/ReflectionGroupHeadline_reflectionGroup.graphql'
import {cn} from '../../ui/cn'
import ReflectionGroupTitleEditor from './ReflectionGroupTitleEditor'

const HEADLINE_GROW_DURATION = 400

interface Props {
  meeting: ReflectionGroupHeadline_meeting$key
  reflectionGroup: ReflectionGroupHeadline_reflectionGroup$key
  isDropTarget: boolean
  isForming: boolean
  isHidden: boolean
  onLineCountChange: (lineCount: number) => void
}

const ReflectionGroupHeadline = forwardRef((props: Props, ref: Ref<HTMLDivElement>) => {
  const {
    meeting: meetingRef,
    reflectionGroup: reflectionGroupRef,
    isDropTarget,
    isForming,
    isHidden,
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
  const {localPhase, localStage} = meeting
  const {phaseType} = localPhase
  const canEdit = (phaseType === 'group' || phaseType === 'vote') && !localStage.isComplete
  return (
    <motion.div
      ref={ref}
      className={cn(
        'overflow-hidden rounded-t-card transition-colors duration-200',
        isDropTarget && 'bg-callout-info-fill',
        isHidden && 'opacity-0'
      )}
      initial={isForming && !isReducedMotion ? {height: 0} : false}
      animate={{height: 'auto'}}
      transition={{duration: HEADLINE_GROW_DURATION / 1000, ease: 'easeInOut'}}
    >
      <div className='flex pt-2.5 pr-3 pb-[9px] pl-4'>
        <ReflectionGroupTitleEditor
          isExpanded={false}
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
