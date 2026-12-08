import {Link} from '@tanstack/react-router'
import type {MeetingTypeEnum} from '../../../__generated__/SummarySheet_meeting.graphql'
import {Button} from '../../../ui/Button/Button'
import {cn} from '../../../ui/cn'
import focusOutlineClassName from '../../../ui/focusOutlineClassName'
import getMeetingSummaryLinkOptions from '../../../utils/meetings/getMeetingSummaryLinkOptions'
import meetingDiscussionLinks from '../../../utils/meetings/meetingDiscussionLinks'
import paneActionsRowClassName from '../pane/paneActionsRowClassName'
import paneButtonLabelWrapClassName from '../pane/paneButtonLabelWrapClassName'
import PastMeetingMoreMenu from './PastMeetingMoreMenu'

interface Props {
  meetingId: string
  meetingType: MeetingTypeEnum
  summaryPageId: string | null
  teamName: string
  timelineEventId: string
  onArchived: () => void
}

const linkButtonClassName = cn(focusOutlineClassName, paneButtonLabelWrapClassName)

const PastMeetingActions = (props: Props) => {
  const {meetingId, meetingType, summaryPageId, teamName, timelineEventId, onArchived} = props
  const discussionLink = meetingDiscussionLinks[meetingType]
  return (
    <div className={paneActionsRowClassName}>
      <Button asChild variant='dialogPrimary' size='md' className={linkButtonClassName}>
        <Link {...getMeetingSummaryLinkOptions(meetingId, summaryPageId)} preload={false}>
          Open summary
        </Link>
      </Button>
      <Button asChild variant='outline' size='md' className={linkButtonClassName}>
        <Link
          to='/meet/$meetingId/$'
          params={{meetingId, _splat: discussionLink.splat}}
          preload={false}
        >
          {discussionLink.label}
        </Link>
      </Button>
      <PastMeetingMoreMenu
        timelineEventId={timelineEventId}
        teamName={teamName}
        onArchived={onArchived}
      />
    </div>
  )
}

export default PastMeetingActions
