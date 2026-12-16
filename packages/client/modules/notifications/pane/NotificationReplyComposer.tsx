import type {Editor} from '@tiptap/core'
import graphql from 'babel-plugin-relay/macro'
import type {RefObject} from 'react'
import {useFragment} from 'react-relay'
import type {NotificationReplyComposer_discussion$key} from '../../../__generated__/NotificationReplyComposer_discussion.graphql'
import type {NotificationReplyComposer_viewer$key} from '../../../__generated__/NotificationReplyComposer_viewer.graphql'
import DiscussionThreadInput, {type ReplyTarget} from '../../../components/DiscussionThreadInput'
import getMaxThreadSortOrder from './getMaxThreadSortOrder'

interface Props {
  discussion: NotificationReplyComposer_discussion$key
  viewer: NotificationReplyComposer_viewer$key
  replyTarget: ReplyTarget | null
  editorRef?: RefObject<Editor | null>
}

const NotificationReplyComposer = (props: Props) => {
  const {discussion: discussionRef, viewer: viewerRef, replyTarget, editorRef} = props
  const discussion = useFragment(
    graphql`
      fragment NotificationReplyComposer_discussion on Discussion {
        ...DiscussionThreadInput_discussion
        thread(first: 1000) @connection(key: "DiscussionThread_thread") {
          edges {
            node {
              id
              threadSortOrder
              replies {
                threadSortOrder
              }
            }
          }
        }
      }
    `,
    discussionRef
  )
  const viewer = useFragment(
    graphql`
      fragment NotificationReplyComposer_viewer on User {
        ...DiscussionThreadInput_viewer
      }
    `,
    viewerRef
  )
  const threadables = discussion.thread.edges.map(({node}) => node)
  return (
    <div className='mt-4'>
      <DiscussionThreadInput
        key={replyTarget?.id}
        allowedThreadables={['comment']}
        replyTarget={replyTarget}
        autoFocus={false}
        shouldScrollIntoView={false}
        getMaxSortOrder={() => getMaxThreadSortOrder(threadables, replyTarget)}
        discussion={discussion}
        viewer={viewer}
        editorRef={editorRef}
      />
    </div>
  )
}

export default NotificationReplyComposer
