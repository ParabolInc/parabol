import graphql from 'babel-plugin-relay/macro'
import type {ReactNode} from 'react'
import {useFragment} from 'react-relay'
import type {PollCard_meeting$key} from '~/__generated__/PollCard_meeting.graphql'
import type {PollCard_poll$key} from '~/__generated__/PollCard_poll.graphql'
import useAtmosphere from '~/hooks/useAtmosphere'
import {cn} from '~/ui/cn'
import {PollOutlined} from '~/ui/icons'
import getPollKindLabel from '~/utils/polls/getPollKindLabel'
import getPollStatusNote from '~/utils/polls/getPollStatusNote'
import PollChoiceList from './PollChoiceList'
import PollStatusChip from './PollStatusChip'
import PollTurnout from './PollTurnout'

interface Props {
  pollRef: PollCard_poll$key
  meetingRef: PollCard_meeting$key | null
  footer: ReactNode
}

const PollCard = (props: Props) => {
  const {pollRef, meetingRef, footer} = props
  const poll = useFragment(
    graphql`
      fragment PollCard_poll on Poll {
        ...PollChoiceList_poll
        ...PollTurnout_poll
        title
        allowMultiple
        isAnonymous
        hideResults
        closedAt
        closedBy {
          id
          preferredName
        }
        createdByUser {
          id
        }
        viewerOptionIds
        options {
          title
        }
      }
    `,
    pollRef
  )
  const meeting = useFragment(
    graphql`
      fragment PollCard_meeting on NewMeeting {
        ...PollTurnout_meeting
      }
    `,
    meetingRef
  )
  const {viewerId} = useAtmosphere()
  const {title, allowMultiple, isAnonymous, hideResults, closedBy, options} = poll
  const isClosed = !!poll.closedAt
  const kindLabel = getPollKindLabel(
    options.map((option) => option.title),
    allowMultiple
  )
  const status = isClosed ? 'closed' : isAnonymous ? 'anonymous' : 'live'
  const statusNote = getPollStatusNote({
    isClosed,
    closedByName: closedBy?.preferredName ?? null,
    isClosedByViewer: closedBy?.id === viewerId,
    isViewerAuthor: poll.createdByUser.id === viewerId,
    areResultsHeldUntilClose: isAnonymous || hideResults,
    allowMultiple,
    hasViewerVoted: poll.viewerOptionIds.length > 0
  })
  return (
    <div
      role='group'
      aria-label={`Poll: ${title}`}
      className={cn(
        'mt-1.5 mr-3 flex flex-col gap-2.5 rounded-lg border border-hairline-strong px-3 pt-3 pb-2.5',
        isClosed ? 'bg-surface-app dark:bg-grape-850' : 'bg-surface-card'
      )}
    >
      <div className='flex items-center gap-1.5 font-semibold text-fg-secondary text-xs'>
        <PollOutlined className='text-base' />
        <span>{`Poll · ${kindLabel}`}</span>
        <PollStatusChip status={status} />
      </div>
      <div className='wrap-anywhere font-semibold text-[15px] text-fg-primary leading-[21px]'>
        {title}
      </div>
      <PollChoiceList pollRef={poll} />
      <div className='flex flex-wrap items-center gap-x-2 gap-y-1 border-hairline border-t pt-2.5 text-fg-secondary text-xs'>
        <PollTurnout pollRef={poll} meetingRef={meeting ?? null} />
        {footer}
        <span className='basis-full'>{statusNote}</span>
      </div>
    </div>
  )
}

export default PollCard
