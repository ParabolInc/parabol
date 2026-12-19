import graphql from 'babel-plugin-relay/macro'
import type {ReactNode} from 'react'
import {useFragment} from 'react-relay'
import type {PollCard_meeting$key} from '~/__generated__/PollCard_meeting.graphql'
import type {PollCard_poll$key} from '~/__generated__/PollCard_poll.graphql'
import useAtmosphere from '~/hooks/useAtmosphere'
import {cn} from '~/ui/cn'
import {PollOutlined} from '~/ui/icons'
import getPollClosedNote from '~/utils/polls/getPollClosedNote'
import getPollKindLabel from '~/utils/polls/getPollKindLabel'
import getPollScaleAverage from '~/utils/polls/getPollScaleAverage'
import isScalePoll from '~/utils/polls/isScalePoll'
import PollCardMenu from './PollCardMenu'
import PollChoiceList from './PollChoiceList'
import PollCloseButton from './PollCloseButton'
import PollStatusChip from './PollStatusChip'
import PollTurnout from './PollTurnout'
import usePollCardActions from './usePollCardActions'

interface Props {
  pollRef: PollCard_poll$key
  meetingRef: PollCard_meeting$key | null
  hasReplies: boolean
  footer: ReactNode
}

const PollCard = (props: Props) => {
  const {pollRef, meetingRef, hasReplies, footer} = props
  const poll = useFragment(
    graphql`
      fragment PollCard_poll on Poll {
        ...PollChoiceList_poll
        ...PollTurnout_poll
        ...PollCardMenu_poll
        id
        pollAuthorId: createdBy
        title
        allowMultiple
        isAnonymous
        hideResults
        closedAt
        closedBy {
          id
          preferredName
        }
        options {
          title
          voteCount
        }
        voters {
          id
        }
      }
    `,
    pollRef
  )
  const meeting = useFragment(
    graphql`
      fragment PollCard_meeting on NewMeeting {
        ...PollTurnout_meeting
        facilitatorUserId
        endedAt
      }
    `,
    meetingRef
  )
  const {viewerId} = useAtmosphere()
  const {actions, editPoll, closePoll, isClosing} = usePollCardActions(poll, meeting, hasReplies)
  const {title, allowMultiple, isAnonymous, closedBy, options} = poll
  const isClosed = !!poll.closedAt
  const optionTitles = options.map((option) => option.title)
  const kindLabel = getPollKindLabel(optionTitles, allowMultiple)
  const scaleAverage = isScalePoll(optionTitles)
    ? getPollScaleAverage(
        options.map((option) => ({title: option.title, voteCount: option.voteCount ?? null}))
      )
    : null
  const status = isClosed ? 'closed' : isAnonymous ? 'anonymous' : 'live'
  return (
    <div
      role='group'
      aria-label={`Poll: ${title}`}
      className={cn(
        'relative mt-1.5 mr-3 flex flex-col gap-2.5 rounded-lg border border-hairline-strong px-3 pt-3 pb-2.5',
        isClosed ? 'bg-surface-app' : 'bg-surface-card'
      )}
    >
      <div className='flex items-center gap-1.5 pr-7 font-semibold text-fg-secondary text-xs'>
        <PollOutlined className='text-base' />
        <span>{`Poll · ${kindLabel}`}</span>
        <PollStatusChip status={status} />
      </div>
      <PollCardMenu
        pollRef={poll}
        actions={actions}
        onEdit={editPoll}
        onClose={closePoll}
        isClosing={isClosing}
      />
      <div className='wrap-anywhere font-semibold text-[15px] text-fg-primary leading-[21px]'>
        {title}
      </div>
      <PollChoiceList pollRef={poll} />
      <div className='flex flex-wrap items-center gap-x-2 gap-y-1 border-hairline border-t pt-2.5 text-fg-secondary text-xs'>
        <PollTurnout pollRef={poll} meetingRef={meeting ?? null} />
        {actions.canClose && <PollCloseButton isClosing={isClosing} onClose={closePoll} />}
        {footer}
        {scaleAverage && <span className='basis-full'>{`Average ${scaleAverage}`}</span>}
        {isClosed && <span className='basis-full'>{getPollClosedNote(closedBy, viewerId)}</span>}
      </div>
    </div>
  )
}

export default PollCard
