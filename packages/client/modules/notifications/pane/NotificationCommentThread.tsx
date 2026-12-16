import graphql from 'babel-plugin-relay/macro'
import {type ReactNode, useEffect} from 'react'
import {commitLocalUpdate, useFragment} from 'react-relay'
import type {NotificationCommentThread_discussion$key} from '../../../__generated__/NotificationCommentThread_discussion.graphql'
import type {NotificationCommentThread_viewer$key} from '../../../__generated__/NotificationCommentThread_viewer.graphql'
import type {ThreadedCommentBase_comment$key} from '../../../__generated__/ThreadedCommentBase_comment.graphql'
import type {DiscussionThreadables} from '../../../components/DiscussionThreadList'
import ThreadedCommentBase from '../../../components/ThreadedCommentBase'
import ThreadedItem from '../../../components/ThreadedItem'
import useAtmosphere from '../../../hooks/useAtmosphere'
import useRefreshInterval from '../../../hooks/useRefreshInterval'
import {MIN} from '../../../utils/date/relativeDate'
import getCommentThreadExcerpt, {type ThreadComment} from './getCommentThreadExcerpt'

interface Props {
  discussion: NotificationCommentThread_discussion$key
  viewer: NotificationCommentThread_viewer$key
  comment: ThreadComment & {readonly isActive: boolean} & ThreadedCommentBase_comment$key
  hasItemBefore: boolean
  canReply: boolean
  children?: ReactNode
}

const NotificationCommentThread = (props: Props) => {
  const {
    discussion: discussionRef,
    viewer: viewerRef,
    comment,
    hasItemBefore,
    canReply,
    children
  } = props
  useRefreshInterval(MIN)
  const discussion = useFragment(
    graphql`
      fragment NotificationCommentThread_discussion on Discussion {
        id
        ...ThreadedItem_discussion
        ...ThreadedCommentBase_discussion
        thread(first: 1000) @connection(key: "DiscussionThread_thread") {
          edges {
            node {
              id
              ...ThreadedItem_threadable
            }
          }
        }
      }
    `,
    discussionRef
  )
  const viewer = useFragment(
    graphql`
      fragment NotificationCommentThread_viewer on User {
        ...ThreadedItem_viewer
        ...ThreadedCommentBase_viewer
      }
    `,
    viewerRef
  )
  const atmosphere = useAtmosphere()
  const {id: discussionId} = discussion
  useEffect(
    () => () => {
      commitLocalUpdate(atmosphere, (store) => {
        store.get(discussionId)?.setValue(null, 'replyingTo')
      })
    },
    [atmosphere, discussionId]
  )
  const allowedThreadables: DiscussionThreadables[] = canReply ? ['comment'] : []
  const threadables = discussion.thread.edges.map(({node}) => node)
  const isTombstoneOutsideThread =
    !comment.isActive && !threadables.some(({id}) => id === comment.id)
  return (
    <>
      {isTombstoneOutsideThread ? (
        <ThreadedCommentBase
          allowedThreadables={allowedThreadables}
          comment={comment}
          discussion={discussion}
          viewer={viewer}
          repliesList={[]}
          getMaxSortOrder={() => 0}
        />
      ) : (
        getCommentThreadExcerpt(threadables, comment, hasItemBefore).map((threadable) => (
          <ThreadedItem
            key={threadable.id}
            allowedThreadables={allowedThreadables}
            threadable={threadable}
            discussion={discussion}
            viewer={viewer}
          />
        ))
      )}
      {children}
    </>
  )
}

export default NotificationCommentThread
