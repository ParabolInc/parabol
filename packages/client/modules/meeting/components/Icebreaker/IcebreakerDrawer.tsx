import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {IcebreakerDrawer_meeting$key} from '../../../../__generated__/IcebreakerDrawer_meeting.graphql'
import DiscussionDrawer from '../../../../components/DiscussionDrawer'
import ResponsiveDashSidebar from '../../../../components/ResponsiveDashSidebar'
import useRightDrawer from '../../../../hooks/useRightDrawer'
import {DiscussionThreadEnum} from '../../../../types/constEnums'
import IcebreakerAnswerTab from './IcebreakerAnswerTab'

interface Props {
  meetingRef: IcebreakerDrawer_meeting$key
}

// the drawer later phases open for discussion, here with the viewer's answer instead
const IcebreakerDrawer = ({meetingRef}: Props) => {
  const meeting = useFragment(
    graphql`
      fragment IcebreakerDrawer_meeting on NewMeeting {
        ...DiscussionDrawerTranscripts_meeting
        ...IcebreakerAnswerTab_meeting
        id
        # the drawer's state is client-only, kept on each kind of meeting that has an Icebreaker
        ... on ActionMeeting {
          rightDrawerOpen
        }
        ... on PokerMeeting {
          rightDrawerOpen
        }
        ... on RetrospectiveMeeting {
          rightDrawerOpen
        }
      }
    `,
    meetingRef
  )
  const {id: meetingId} = meeting
  const rightDrawerOpen = meeting.rightDrawerOpen ?? null
  const [toggleDrawer, setActiveTab] = useRightDrawer(meetingId, 'answer', false)
  return (
    <ResponsiveDashSidebar
      isOpen={rightDrawerOpen != null}
      isRightDrawer
      onToggle={toggleDrawer}
      sidebarWidth={DiscussionThreadEnum.WIDTH}
    >
      <DiscussionDrawer
        hideDiscussion
        onToggle={toggleDrawer}
        allowedThreadables={[]}
        autoFocus={false}
        meetingRef={meeting}
        meetingId={meetingId}
        answerContent={<IcebreakerAnswerTab meetingRef={meeting} />}
        activeTab={rightDrawerOpen}
        onChangeTab={setActiveTab}
      />
    </ResponsiveDashSidebar>
  )
}

export default IcebreakerDrawer
