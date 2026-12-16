import {Link} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {SupportThreadListRow_thread$key} from '../../../__generated__/SupportThreadListRow_thread.graphql'
import getNotificationRowElementId from '../getNotificationRowElementId'
import getNotificationRowLinkClassName from '../getNotificationRowLinkClassName'
import getSelectionSearch from '../getSelectionSearch'
import getHistoryRowTime from '../history/getHistoryRowTime'
import NotificationAvatar from '../NotificationAvatar'
import NotificationRowMeta from '../NotificationRowMeta'

interface Props {
  thread: SupportThreadListRow_thread$key
  isSelected: boolean
  now: number
  replace: boolean
}

const SupportThreadListRow = (props: Props) => {
  const {thread: threadRef, isSelected, now, replace} = props
  const thread = useFragment(
    graphql`
      fragment SupportThreadListRow_thread on SupportThread {
        id
        threadStatus: status
        subject
        lastMessageAt
        organization {
          name
        }
        lastMessage {
          plaintextContent
          author {
            name
            isStaff
          }
        }
      }
    `,
    threadRef
  )
  const {id, threadStatus, subject, lastMessageAt, organization, lastMessage} = thread
  const isResolved = threadStatus === 'resolved'
  const snippet = lastMessage?.plaintextContent
  const lastStaffAuthorName =
    !isResolved && snippet && lastMessage?.author?.isStaff ? lastMessage.author.name : null
  return (
    <Link
      id={getNotificationRowElementId(id)}
      to='/notifications/history'
      search={(prev) => ({...prev, ...getSelectionSearch({kind: 'supportThread', id})})}
      replace={replace}
      aria-current={isSelected ? 'page' : undefined}
      className={getNotificationRowLinkClassName(isSelected)}
    >
      <NotificationAvatar source={{kind: 'parabol'}} className='size-9' />
      <div className='min-w-0 flex-1'>
        <div className='wrap-break-word line-clamp-2 text-sm leading-5'>
          {lastStaffAuthorName === null ? (
            <>
              <b>{subject}</b> with Parabol Support
            </>
          ) : (
            <>
              <b>{lastStaffAuthorName}</b> · Parabol Support: {snippet}
            </>
          )}
        </div>
        <NotificationRowMeta
          time={getHistoryRowTime(lastMessageAt, now)}
          place={organization.name}
          resolvedLabel={isResolved ? 'Resolved' : undefined}
          statusLabel={isResolved ? undefined : 'Open'}
        />
      </div>
    </Link>
  )
}

export default SupportThreadListRow
