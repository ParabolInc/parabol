import graphql from 'babel-plugin-relay/macro'
import {forwardRef, type Ref} from 'react'
import {useFragment} from 'react-relay'
import type {ReflectionGroupHeader_meeting$key} from '../__generated__/ReflectionGroupHeader_meeting.graphql'
import type {ReflectionGroupHeader_reflectionGroup$key} from '../__generated__/ReflectionGroupHeader_reflectionGroup.graphql'
import {PortalStatus} from '../hooks/usePortal'
import {cn} from '../ui/cn'
import {GROUP, VOTE} from '../utils/constants'
import ReflectionGroupTitleEditor from './ReflectionGroup/ReflectionGroupTitleEditor'
import ReflectionGroupVoting from './ReflectionGroupVoting'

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
      }
    `,
    reflectionGroupRef
  )
  const {
    localStage,
    localPhase: {phaseType}
  } = meeting
  const canEdit = (phaseType === GROUP || phaseType === VOTE) && !localStage.isComplete
  const isExpanded = portalStatus !== PortalStatus.Exiting

  return (
    <div
      className={cn(
        'relative mx-3 flex w-full max-w-74 shrink-0 items-start justify-between gap-2 py-1.5 pl-4 text-[14px]',
        // Without votes, the title is as wide as it is in the closed group
        phaseType === VOTE ? 'pr-2' : 'pr-3'
      )}
      ref={ref}
    >
      <ReflectionGroupTitleEditor
        isExpanded={isExpanded}
        isPending={isTitlePending}
        reflectionGroup={reflectionGroup}
        meeting={meeting}
        readOnly={!canEdit}
      />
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
