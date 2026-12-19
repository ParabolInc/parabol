import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {PollChoiceList_poll$key} from '~/__generated__/PollChoiceList_poll.graphql'
import useVotePollMutation from '~/mutations/useVotePollMutation'
import getNextPollVote from '~/utils/polls/getNextPollVote'
import getPollWinnerIds from '~/utils/polls/getPollWinnerIds'
import isScalePoll from '~/utils/polls/isScalePoll'
import PollChoice from './PollChoice'
import PollScale from './PollScale'

interface Props {
  pollRef: PollChoiceList_poll$key
}

const PollChoiceList = ({pollRef}: Props) => {
  const poll = useFragment(
    graphql`
      fragment PollChoiceList_poll on Poll {
        id
        title
        allowMultiple
        closedAt
        viewerOptionIds
        voters {
          id
        }
        options {
          id
          title
          voteCount
          voters {
            id
            picture
            preferredName
          }
        }
      }
    `,
    pollRef
  )
  const [votePoll] = useVotePollMutation()
  const {id: pollId, title, allowMultiple, viewerOptionIds} = poll
  const isClosed = !!poll.closedAt
  const options = poll.options.map((option) => ({
    ...option,
    voteCount: option.voteCount ?? null,
    voters: option.voters ?? null
  }))
  const winnerIds = isClosed ? getPollWinnerIds(options) : []
  const totalVotes = allowMultiple
    ? poll.voters.length
    : options.reduce((sum, {voteCount}) => sum + (voteCount ?? 0), 0)
  const vote = (optionId: string) => {
    if (isClosed) return
    const optionIds = getNextPollVote(viewerOptionIds, optionId, allowMultiple)
    votePoll({variables: {pollId, optionIds}})
  }
  if (isScalePoll(options.map((option) => option.title))) {
    return (
      <PollScale
        title={title}
        options={options}
        viewerOptionIds={viewerOptionIds}
        isClosed={isClosed}
        isMultiple={allowMultiple}
        onVote={vote}
      />
    )
  }
  return (
    <div
      role={allowMultiple ? 'group' : 'radiogroup'}
      aria-label={title}
      className='flex flex-col gap-1.5'
    >
      {options.map((option) => {
        const isSelected = viewerOptionIds.includes(option.id)
        const isWinner = winnerIds.includes(option.id)
        return (
          <PollChoice
            key={option.id}
            label={option.title}
            isSelected={isSelected}
            role={allowMultiple ? 'checkbox' : 'radio'}
            voteCount={option.voteCount}
            totalVotes={totalVotes}
            voters={option.voters}
            isWinner={isWinner}
            isDimmed={isClosed && !isWinner && !isSelected}
            isClosed={isClosed}
            onVote={() => vote(option.id)}
          />
        )
      })}
    </div>
  )
}

export default PollChoiceList
