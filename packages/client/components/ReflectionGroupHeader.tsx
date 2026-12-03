import graphql from 'babel-plugin-relay/macro'
import {type CSSProperties, forwardRef, type Ref} from 'react'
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
  /** Makes room for the votes, as in the closed group */
  style?: CSSProperties
}

const ReflectionGroupHeader = forwardRef((props: Props, ref: Ref<HTMLDivElement>) => {
  const {
    meeting: meetingRef,
    reflectionGroup: reflectionGroupRef,
    portalStatus,
    isTitlePending,
    style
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
        'relative mx-3 flex w-full max-w-74 shrink-0 py-2.5 pr-3 pl-4',
        // The "Topic" placeholder is under AA on surface-group-open in light
        'not-dark:[--color-fg-muted:var(--color-fg-secondary)]',
        phaseType === VOTE && 'min-h-11'
      )}
      style={style}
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
        <div className='absolute top-2 right-2'>
          <ReflectionGroupVoting reflectionGroup={reflectionGroup} meeting={meeting} />
        </div>
      )}
    </div>
  )
})

export default ReflectionGroupHeader
