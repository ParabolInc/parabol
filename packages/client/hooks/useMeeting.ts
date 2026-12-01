import graphql from 'babel-plugin-relay/macro'
import {readInlineData} from 'relay-runtime'
import type {useMeeting_meeting$key} from '~/__generated__/useMeeting_meeting.graphql'
import {Breakpoint} from '../types/constEnums'
import useBreakpoint from './useBreakpoint'
import useDemoMeeting from './useDemoMeeting'
import useDocumentTitle from './useDocumentTitle'
import useEndMeetingHotkey from './useEndMeetingHotkey'
import useGotoNext, {type StepWithinStage} from './useGotoNext'
import useGotoNextHotkey from './useGotoNextHotkey'
import useGotoPrevHotkey from './useGotoPrevHotkey'
import useGotoStageId from './useGotoStageId'
import useHandleMenuClick from './useHandleMenuClick'
import useMeetingLocalState from './useMeetingLocalState'
import useMobileSidebarDefaultClosed from './useMobileSidebarDefaultClosed'
import useToggleSidebar from './useToggleSidebar'

const useMeeting = (meetingRef: useMeeting_meeting$key, stepWithinStage?: StepWithinStage) => {
  const meeting = readInlineData(
    graphql`
      fragment useMeeting_meeting on NewMeeting @inline {
        ...useGotoStageId_meeting
        ...useGotoNext_meeting
        ...useGotoPrev_meeting
        ...useMeetingLocalState_meeting
        id
        meetingType
        name
        showSidebar
        team {
          name
        }
      }
    `,
    meetingRef
  )
  const {id: meetingId, meetingType, name: meetingName, team} = meeting
  const {name: teamName} = team
  const gotoStageId = useGotoStageId(meeting)
  const handleGotoNext = useGotoNext(meeting, gotoStageId, stepWithinStage)
  const safeRoute = useMeetingLocalState(meeting)
  useEndMeetingHotkey(meetingId, meetingType)
  useGotoNextHotkey(handleGotoNext.gotoNext)
  useGotoPrevHotkey(meeting, gotoStageId, stepWithinStage)
  const demoPortal = useDemoMeeting()
  useDocumentTitle(`${meetingName} | ${teamName}`, meetingName)
  const isDesktop = useBreakpoint(Breakpoint.SIDEBAR_LEFT)
  const toggleSidebar = useToggleSidebar(meetingId)
  const handleMenuClick = useHandleMenuClick(meetingId, isDesktop)
  useMobileSidebarDefaultClosed(isDesktop, meetingId)
  return {
    demoPortal,
    handleGotoNext,
    gotoStageId,
    safeRoute,
    toggleSidebar,
    isDesktop,
    handleMenuClick
  }
}

export default useMeeting
