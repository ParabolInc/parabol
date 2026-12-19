import graphql from 'babel-plugin-relay/macro'
import {type ReactNode, useContext} from 'react'
import {commitLocalUpdate, useFragment} from 'react-relay'
import type {ThreadedPollBase_discussion$key} from '~/__generated__/ThreadedPollBase_discussion.graphql'
import type {ThreadedPollBase_poll$key} from '~/__generated__/ThreadedPollBase_poll.graphql'
import type {ThreadedPollBase_viewer$key} from '~/__generated__/ThreadedPollBase_viewer.graphql'
import useAtmosphere from '../hooks/useAtmosphere'
import anonymousAvatar from '../styles/theme/images/anonymous-avatar.svg'
import deletedAvatar from '../styles/theme/images/deleted-avatar-placeholder.svg'
import relativeDate from '../utils/date/relativeDate'
import DiscussionThreadInput from './DiscussionThreadInput'
import type {DiscussionThreadables} from './DiscussionThreadList'
import PollCard from './Poll/PollCard'
import PollMakeTaskButton from './Poll/PollMakeTaskButton'
import PollMeetingContext from './Poll/PollMeetingContext'
import ThreadedAvatarColumn from './ThreadedAvatarColumn'
import ThreadedItemHeaderDescription from './ThreadedItemHeaderDescription'
import ThreadedItemWrapper from './ThreadedItemWrapper'
import ThreadedReplyButton from './ThreadedReplyButton'

interface Props {
  allowedThreadables: DiscussionThreadables[]
  pollRef: ThreadedPollBase_poll$key
  discussionRef: ThreadedPollBase_discussion$key
  viewerRef: ThreadedPollBase_viewer$key
  repliesList: ReactNode
  getMaxSortOrder: () => number
}

const ThreadedPollBase = (props: Props) => {
  const {allowedThreadables, pollRef, discussionRef, viewerRef, repliesList, getMaxSortOrder} =
    props
  const poll = useFragment(
    graphql`
      fragment ThreadedPollBase_poll on Poll {
        ...PollCard_poll
        ...PollMakeTaskButton_poll
        id
        createdAt
        deletedAt
        pollAuthorId: createdBy
        createdByUser {
          picture
          preferredName
        }
        replies {
          id
        }
      }
    `,
    pollRef
  )
  const discussion = useFragment(
    graphql`
      fragment ThreadedPollBase_discussion on Discussion {
        ...DiscussionThreadInput_discussion
        ...PollMakeTaskButton_discussion
        id
        replyingTo {
          id
        }
      }
    `,
    discussionRef
  )
  const viewer = useFragment(
    graphql`
      fragment ThreadedPollBase_viewer on User {
        ...DiscussionThreadInput_viewer
      }
    `,
    viewerRef
  )
  const atmosphere = useAtmosphere()
  const {id: pollId, createdAt, deletedAt, pollAuthorId, createdByUser, replies} = poll
  const {id: discussionId, replyingTo} = discussion
  const pollMeetingRef = useContext(PollMeetingContext)
  const onReply = () => {
    commitLocalUpdate(atmosphere, (store) => {
      const pollRecord = store.get(pollId)
      if (!pollRecord) return
      store.get(discussionId)?.setLinkedRecord(pollRecord, 'replyingTo')
    })
  }
  const picture = deletedAt ? deletedAvatar : pollAuthorId ? createdByUser.picture : anonymousAvatar
  return (
    <ThreadedItemWrapper isReply={false}>
      <ThreadedAvatarColumn isReply={false} picture={picture} />
      <div className='flex w-[calc(100%-56px)] flex-col pb-2'>
        {deletedAt ? (
          <ThreadedItemHeaderDescription title='Poll deleted' subTitle={relativeDate(deletedAt)} />
        ) : (
          <>
            <ThreadedItemHeaderDescription
              title={pollAuthorId ? createdByUser.preferredName : 'Anonymous'}
              subTitle={`started a poll · ${relativeDate(createdAt)}`}
            >
              <div className='pr-3 font-semibold text-fg-secondary'>
                <ThreadedReplyButton onReply={onReply} />
              </div>
            </ThreadedItemHeaderDescription>
            <PollCard
              pollRef={poll}
              meetingRef={pollMeetingRef}
              hasReplies={replies.length > 0}
              footer={
                allowedThreadables.includes('task') && (
                  <PollMakeTaskButton
                    pollRef={poll}
                    discussionRef={discussion}
                    getMaxSortOrder={getMaxSortOrder}
                  />
                )
              }
            />
          </>
        )}
        {repliesList}
        {replyingTo?.id === pollId && (
          <DiscussionThreadInput
            allowedThreadables={allowedThreadables}
            isReply
            discussion={discussion}
            viewer={viewer}
            getMaxSortOrder={getMaxSortOrder}
          />
        )}
      </div>
    </ThreadedItemWrapper>
  )
}

export default ThreadedPollBase
