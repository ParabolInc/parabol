import graphql from 'babel-plugin-relay/macro'
import {useCallback} from 'react'
import {useFragment} from 'react-relay'
import type {SupportThreadPane_thread$key} from '../../../__generated__/SupportThreadPane_thread.graphql'
import type {SupportThreadReplyBox_viewer$key} from '../../../__generated__/SupportThreadReplyBox_viewer.graphql'
import CommentingStatusText from '../../../components/CommentingStatusText'
import getSupportScrollFollowKey from '../../support/getSupportScrollFollowKey'
import SupportMessageList from '../../support/SupportMessageList'
import useScrollToNewest from '../../support/useScrollToNewest'
import useSupportSendQueue from '../../support/useSupportSendQueue'
import notificationsDetailColumnSelector from '../notificationsDetailColumnSelector'
import getIsSupportCustomerMember from './getIsSupportCustomerMember'
import SupportThreadHeader from './SupportThreadHeader'
import SupportThreadPeople from './SupportThreadPeople'
import SupportThreadReplyBox from './SupportThreadReplyBox'
import SupportThreadResolvedLine from './SupportThreadResolvedLine'
import SupportThreadSeeLine from './SupportThreadSeeLine'
import useMarkSupportThreadSeen from './useMarkSupportThreadSeen'

interface Props {
  thread: SupportThreadPane_thread$key
  viewerId: string
  viewer: SupportThreadReplyBox_viewer$key
}

graphql`
  query SupportThreadPaneQuery($threadId: ID!) {
    viewer {
      id
      ...SupportThreadReplyBox_viewer
      supportThread(id: $threadId) {
        id
        ...SupportThreadPane_thread
      }
    }
  }
`

const SupportThreadPane = ({thread: threadRef, viewerId, viewer}: Props) => {
  const thread = useFragment(
    graphql`
      fragment SupportThreadPane_thread on SupportThread {
        id
        status
        unreadCount
        organization {
          id
          name
        }
        typingAuthors {
          name
        }
        members {
          userId
          isStaff
        }
        messages {
          id
          isInternal
          author {
            userId
          }
          ...SupportMessageList_messages
        }
        ...SupportThreadHeader_thread
        ...SupportThreadPeople_thread
        ...SupportThreadResolvedLine_thread
        ...SupportThreadReplyBox_thread
      }
    `,
    threadRef
  )
  const {id, status, unreadCount, organization, typingAuthors, members, messages} = thread
  const customerMessages = messages.filter(({isInternal}) => !isInternal)
  const newestOtherMessageId =
    customerMessages.findLast(({author}) => author?.userId !== viewerId)?.id ?? null
  useMarkSupportThreadSeen({id, unreadCount, newestOtherMessageId})
  const pendingMessages = useSupportSendQueue(id, false)
  const {regionRef, scrollToNewest} = useScrollToNewest(
    id,
    getSupportScrollFollowKey([...customerMessages, ...pendingMessages], typingAuthors)
  )
  const attachDetailColumnRegion = useCallback(
    (messagesBlock: HTMLDivElement | null) => {
      regionRef.current =
        messagesBlock?.closest<HTMLDivElement>(notificationsDetailColumnSelector) ?? null
    },
    [regionRef]
  )
  return (
    <>
      <SupportThreadHeader thread={thread} />
      <SupportThreadSeeLine orgName={organization.name} />
      <SupportThreadPeople thread={thread} viewerId={viewerId} />
      <div ref={attachDetailColumnRegion} className='mt-4 flex flex-1 flex-col'>
        <SupportMessageList messages={customerMessages} threadId={id} viewerId={viewerId} />
        {status === 'resolved' && <SupportThreadResolvedLine thread={thread} viewerId={viewerId} />}
        <CommentingStatusText commentorNames={typingAuthors.map(({name}) => name)} />
      </div>
      {getIsSupportCustomerMember(members, viewerId) && (
        <SupportThreadReplyBox key={id} thread={thread} viewer={viewer} onSent={scrollToNewest} />
      )}
    </>
  )
}

export default SupportThreadPane
