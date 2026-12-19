import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {PollMakeTaskButton_discussion$key} from '~/__generated__/PollMakeTaskButton_discussion.graphql'
import type {PollMakeTaskButton_poll$key} from '~/__generated__/PollMakeTaskButton_poll.graphql'
import useCreateDiscussionTask from '~/hooks/useCreateDiscussionTask'
import {plaintextToTipTap} from '~/shared/tiptap/plaintextToTipTap'
import {Button} from '~/ui/Button/Button'
import {SORT_STEP} from '~/utils/constants'
import getPollTaskChoices from '~/utils/polls/getPollTaskChoices'
import PollMakeTaskMenu from './PollMakeTaskMenu'

interface Props {
  pollRef: PollMakeTaskButton_poll$key
  discussionRef: PollMakeTaskButton_discussion$key
  getMaxSortOrder: () => number
}

const PollMakeTaskButton = ({pollRef, discussionRef, getMaxSortOrder}: Props) => {
  const poll = useFragment(
    graphql`
      fragment PollMakeTaskButton_poll on Poll {
        id
        closedAt
        options {
          id
          title
          voteCount
        }
        replies {
          ... on Task {
            plaintextContent
          }
        }
      }
    `,
    pollRef
  )
  const discussion = useFragment(
    graphql`
      fragment PollMakeTaskButton_discussion on Discussion {
        id
        meetingId
        teamId
      }
    `,
    discussionRef
  )
  const {id: discussionId, meetingId, teamId} = discussion
  const [createDiscussionTask, isCreating] = useCreateDiscussionTask(
    discussionId,
    meetingId,
    teamId
  )
  const taskTitles = poll.replies.flatMap(({plaintextContent}) =>
    plaintextContent == null ? [] : [plaintextContent]
  )
  const choices = getPollTaskChoices({
    isClosed: !!poll.closedAt,
    options: poll.options.map((option) => ({...option, voteCount: option.voteCount ?? null})),
    taskTitles
  })
  const makeTask = (title: string) => {
    if (isCreating) return
    createDiscussionTask({
      content: JSON.stringify(plaintextToTipTap(title)),
      threadParentId: poll.id,
      threadSortOrder: getMaxSortOrder() + SORT_STEP
    })
  }
  const [onlyChoice] = choices
  if (!onlyChoice) return null
  if (choices.length > 1) {
    return <PollMakeTaskMenu choices={choices} isCreating={isCreating} onPick={makeTask} />
  }
  return (
    <Button
      variant='outline'
      size='sm'
      className='ml-auto'
      disabled={isCreating}
      onClick={() => makeTask(onlyChoice.title)}
    >
      Make a task
    </Button>
  )
}

export default PollMakeTaskButton
