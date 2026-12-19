import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {RetroDiscussPhase_meeting$key} from '~/__generated__/RetroDiscussPhase_meeting.graphql'
import useBreakpoint from '~/hooks/useBreakpoint'
import useCallbackRef from '~/hooks/useCallbackRef'
import useRightDrawer from '~/hooks/useRightDrawer'
import {ThumbUp} from '~/ui/icons'
import EditorHelpModalContainer from '../containers/EditorHelpModalContainer/EditorHelpModalContainer'
import {Breakpoint, DiscussionThreadEnum} from '../types/constEnums'
import {phaseLabelLookup} from '../utils/meetings/lookups'
import plural from '../utils/plural'
import reportClientError from '../utils/reportClientError'
import DiscussionDrawer from './DiscussionDrawer'
import type {DiscussionThreadables} from './DiscussionThreadList'
import DiscussPhaseReflectionGrid from './DiscussPhaseReflectionGrid'
import LabelHeading from './LabelHeading/LabelHeading'
import MeetingContent from './MeetingContent'
import MeetingHeaderAndPhase from './MeetingHeaderAndPhase'
import MeetingTopBar from './MeetingTopBar'
import PhaseHeaderDescription from './PhaseHeaderDescription'
import PhaseHeaderTitle from './PhaseHeaderTitle'
import PhaseWrapper from './PhaseWrapper'
import ReflectionGroup from './ReflectionGroup/ReflectionGroup'
import ResponsiveDashSidebar from './ResponsiveDashSidebar'
import type {RetroMeetingPhaseProps} from './RetroMeeting'
import RetroMeetingSettings from './RetroMeetingSettings/RetroMeetingSettings'
import RetroSettingsSubviews from './RetroMeetingSettings/RetroSettingsSubviews'
import StageTimerDisplay from './StageTimerDisplay'

interface Props extends RetroMeetingPhaseProps {
  meeting: RetroDiscussPhase_meeting$key
}

const RetroDiscussPhase = (props: Props) => {
  const {avatarGroup, toggleSidebar, meeting: meetingRef} = props
  const meeting = useFragment(
    graphql`
      fragment RetroDiscussPhase_meeting on RetrospectiveMeeting {
        ...DiscussPhaseReflectionGrid_meeting
        ...StageTimerControl_meeting
        ...ReflectionGroup_meeting
        ...StageTimerDisplay_meeting
        ...DiscussionDrawerTranscripts_meeting
        ...PollCard_meeting
        ...DiscussionThreadInput_meeting
        ...RetroMeetingSettings_meeting
        ...RetroSettingsSubviews_meeting
        id
        endedAt
        isCommentUnread
        rightDrawerOpen
        showSidebar
        phases {
          phaseType
          stages {
            id
            ...RetroDiscussPhase_stage @relay(mask: false)
          }
        }
        localStage {
          id
          ...RetroDiscussPhase_stage @relay(mask: false)
        }
        tasks {
          id
        }
      }
    `,
    meetingRef
  )
  const [callbackRef, phaseRef] = useCallbackRef()
  const {
    id: meetingId,
    endedAt,
    localStage,
    showSidebar,
    isCommentUnread,
    rightDrawerOpen,
    phases,
    tasks
  } = meeting
  const {reflectionGroup, discussionId} = localStage
  const allowedThreadables: DiscussionThreadables[] = endedAt ? [] : ['comment', 'task', 'poll']
  const discussStages = phases.find(({phaseType}) => phaseType === 'discuss')?.stages ?? []
  const showLastTopicLine =
    !endedAt && discussStages.at(-1)?.id === localStage.id && tasks.length === 0
  const isDesktop = useBreakpoint(Breakpoint.SINGLE_REFLECTION_COLUMN)
  const [toggleDrawer, setActiveTab] = useRightDrawer(meetingId)
  const title = reflectionGroup?.title ?? ''

  // Uncomment below code to enable Easter Egg:
  // bugs shown on screen when the discussion group title contains "bug"
  //
  // const {isComplete} = localStage

  // reflection group will be null until the server overwrites the placeholder.
  if (!reflectionGroup) return null
  const {voteCount} = reflectionGroup

  const reflections = reflectionGroup.reflections ?? []
  if (!reflectionGroup.reflections) {
    reportClientError(new Error('The discussed reflectionGroup has no reflections'))
  }

  return (
    <MeetingContent ref={callbackRef}>
      <MeetingHeaderAndPhase hideBottomBar={!!endedAt}>
        <MeetingTopBar
          avatarGroup={avatarGroup}
          isCommentUnread={isCommentUnread}
          isMeetingSidebarCollapsed={!showSidebar}
          rightDrawerOpen={rightDrawerOpen}
          toggleSidebar={toggleSidebar}
          toggleDrawer={toggleDrawer}
        >
          <PhaseHeaderTitle>{phaseLabelLookup.discuss}</PhaseHeaderTitle>
          <PhaseHeaderDescription>
            {'Create takeaway task cards to capture next steps'}
          </PhaseHeaderDescription>
        </MeetingTopBar>
        <PhaseWrapper>
          <StageTimerDisplay meeting={meeting} />
          <div className='flex w-full flex-1 flex-col overflow-hidden'>
            <div className='mx-auto max-w-456 select-none px-5'>
              <div className='mb-3 flex items-center'>
                <div className='relative text-2xl'>{`"${title}"`}</div>
                <div className='ml-4 flex items-center rounded-[5em] bg-surface-well px-3 py-0.5 font-semibold text-accent text-base'>
                  <ThumbUp className='mr-0.5 text-[18px]' />
                  {voteCount || 0}
                </div>
              </div>
            </div>
            <div className='mx-auto flex h-full w-full max-w-456 flex-1 single-reflection-column:flex-row flex-col overflow-hidden'>
              <div className='flex single-reflection-column:h-full w-full single-reflection-column:flex-1 flex-col overflow-hidden'>
                <LabelHeading className='normal-case! sticky top-0 z-2 mx-4 bg-surface-app single-reflection-column:pb-2'>
                  {reflections.length} {plural(reflections.length, 'Reflection')}
                </LabelHeading>
                <div className='single-reflection-column:block flex h-full w-full justify-center single-reflection-column:p-0 pb-2 single-reflection-column:pb-4'>
                  {isDesktop ? (
                    <DiscussPhaseReflectionGrid meeting={meeting} />
                  ) : (
                    <ReflectionGroup
                      meetingRef={meeting}
                      phaseRef={phaseRef}
                      reflectionGroupRef={reflectionGroup}
                    />
                  )}
                </div>
              </div>
            </div>
          </div>
        </PhaseWrapper>
        <EditorHelpModalContainer />
      </MeetingHeaderAndPhase>
      <ResponsiveDashSidebar
        isOpen={rightDrawerOpen != null}
        isRightDrawer
        onToggle={toggleDrawer}
        sidebarWidth={DiscussionThreadEnum.WIDTH}
      >
        <RetroSettingsSubviews
          meetingRef={meeting}
          activeTab={rightDrawerOpen}
          onChangeTab={setActiveTab}
          onClose={toggleDrawer}
        >
          <DiscussionDrawer
            discussionId={discussionId!}
            onToggle={toggleDrawer}
            allowedThreadables={allowedThreadables}
            meetingRef={meeting}
            pollMeetingRef={meeting}
            showLastTopicLine={showLastTopicLine}
            settingsContent={
              <RetroMeetingSettings meetingRef={meeting} onOpenSubview={setActiveTab} />
            }
            activeTab={rightDrawerOpen}
            onChangeTab={setActiveTab}
          />
        </RetroSettingsSubviews>
      </ResponsiveDashSidebar>
    </MeetingContent>
  )
}

graphql`
  fragment RetroDiscussPhase_stage on NewMeetingStage {
    ... on RetroDiscussStage {
      isComplete
      discussionId
      reflectionGroup {
        ...ReflectionGroup_reflectionGroup
        id
        title
        voteCount
        reflections {
          id
        }
      }
    }
  }
`

export default RetroDiscussPhase
