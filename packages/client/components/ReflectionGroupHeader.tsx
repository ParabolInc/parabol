import graphql from 'babel-plugin-relay/macro'
import {forwardRef, type Ref} from 'react'
import {useFragment} from 'react-relay'
import type {ReflectionGroupHeader_meeting$key} from '../__generated__/ReflectionGroupHeader_meeting.graphql'
import type {ReflectionGroupHeader_reflectionGroup$key} from '../__generated__/ReflectionGroupHeader_reflectionGroup.graphql'
import {PortalStatus} from '../hooks/usePortal'
import {cn} from '../ui/cn'
import {GROUP, VOTE} from '../utils/constants'
import plural from '../utils/plural'
import ReflectionGroupTitleEditor from './ReflectionGroup/ReflectionGroupTitleEditor'
import ReflectionGroupVoting from './ReflectionGroupVoting'
import BaseTag from './Tag/BaseTag'

interface Props {
  meeting: ReflectionGroupHeader_meeting$key
  reflectionGroup: ReflectionGroupHeader_reflectionGroup$key
  portalStatus: PortalStatus
  isTitlePending: boolean
}

const ReflectionGroupHeader = forwardRef((props: Props, ref: Ref<HTMLDivElement>) => {
  const {
    meeting: meetingRef,
    reflectionGroup: reflectionGroupRef,
    portalStatus,
    isTitlePending
  } = props
  const meeting = useFragment(
    graphql`
      fragment ReflectionGroupHeader_meeting on RetrospectiveMeeting {
        localStage {
          isComplete
        }
        localPhase {
          phaseType
        }
        ...ReflectionGroupTitleEditor_meeting
        ...ReflectionGroupVoting_meeting
      }
    `,
    meetingRef
  )
  const reflectionGroup = useFragment(
    graphql`
      fragment ReflectionGroupHeader_reflectionGroup on RetroReflectionGroup {
        ...ReflectionGroupTitleEditor_reflectionGroup
        ...ReflectionGroupVoting_reflectionGroup
        reflections {
          id
        }
      }
    `,
    reflectionGroupRef
  )
  const {
    localStage,
    localPhase: {phaseType}
  } = meeting
  const {reflections} = reflectionGroup
  const canEdit = (phaseType === GROUP || phaseType === VOTE) && !localStage.isComplete
  const isExpanded = portalStatus !== PortalStatus.Exiting
  const dialogClosed = portalStatus === PortalStatus.Exited || portalStatus === PortalStatus.Exiting

  return (
    <div
      className='relative mx-3 flex w-full max-w-74 shrink-0 items-start justify-between gap-2 py-1.5 pr-2 pl-4 text-[14px]'
      ref={ref}
    >
      <ReflectionGroupTitleEditor
        isExpanded={isExpanded}
        isPending={isTitlePending}
        reflectionGroup={reflectionGroup}
        meeting={meeting}
        readOnly={!canEdit}
      />
      {phaseType === GROUP && (
        <BaseTag
          className={cn(
            'mt-0.5 mr-1 shrink-0',
            dialogClosed ? 'bg-slate-600 text-white' : 'bg-surface-card text-fg-primary'
          )}
        >{`${reflections.length} ${plural(reflections.length, 'Card')}`}</BaseTag>
      )}
      {phaseType === VOTE && (
        <div className='-my-0.5'>
          <ReflectionGroupVoting
            isExpanded={isExpanded}
            reflectionGroup={reflectionGroup}
            meeting={meeting}
          />
        </div>
      )}
    </div>
  )
})

export default ReflectionGroupHeader
