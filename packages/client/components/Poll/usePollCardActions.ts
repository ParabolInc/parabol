import {useContext} from 'react'
import type {PollCard_meeting$data} from '~/__generated__/PollCard_meeting.graphql'
import type {PollCard_poll$data} from '~/__generated__/PollCard_poll.graphql'
import useAtmosphere from '~/hooks/useAtmosphere'
import useClosePollMutation from '~/mutations/useClosePollMutation'
import getPollCardActions from '~/utils/polls/getPollCardActions'
import PollDraftOpenContext from './PollDraftOpenContext'

const usePollCardActions = (
  poll: PollCard_poll$data,
  meeting: PollCard_meeting$data | null | undefined
) => {
  const {viewerId} = useAtmosphere()
  const openPollDraft = useContext(PollDraftOpenContext)
  const [closePoll, isClosing] = useClosePollMutation()
  const {id: pollId, title, allowMultiple, isAnonymous, hideResults, options} = poll
  const actions = getPollCardActions({
    isAuthor: viewerId === poll.pollAuthorId,
    isFacilitator: viewerId === meeting?.facilitatorUserId,
    hasVotes: poll.voters.length > 0,
    hasReplies: poll.replies.length > 0,
    isClosed: !!poll.closedAt,
    isMeetingEnded: !!meeting?.endedAt,
    canOpenDraft: !!openPollDraft
  })
  const editPoll = () => {
    const choiceTitles = options.map((option) => option.title)
    openPollDraft?.({title, options: choiceTitles, allowMultiple, isAnonymous, hideResults})
  }
  const closePollOnce = () => {
    if (!isClosing) closePoll({variables: {pollId}})
  }
  return {actions, editPoll, closePoll: closePollOnce, isClosing}
}

export default usePollCardActions
