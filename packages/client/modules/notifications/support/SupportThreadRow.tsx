import {Link} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {SupportThreadRow_thread$key} from '../../../__generated__/SupportThreadRow_thread.graphql'
import useAtmosphere from '../../../hooks/useAtmosphere'
import relativeDate from '../../../utils/date/relativeDate'
import getNotificationRowElementId from '../getNotificationRowElementId'
import getNotificationRowLinkClassName from '../getNotificationRowLinkClassName'
import getSelectionSearch from '../getSelectionSearch'
import NotificationAvatar from '../NotificationAvatar'
import getIsSupportStaffShownOnline from './getIsSupportStaffShownOnline'
import getSupportLastMessageLine from './getSupportLastMessageLine'
import getSupportStaffName from './getSupportStaffName'
import getSupportThreadTitle from './getSupportThreadTitle'
import SupportOnlineDot from './SupportOnlineDot'
import SupportUnreadCount from './SupportUnreadCount'

interface Props {
  thread: SupportThreadRow_thread$key
  isSelected: boolean
  now: number
  replace: boolean
}

const SupportThreadRow = (props: Props) => {
  const {thread: threadRef, isSelected, now, replace} = props
  const thread = useFragment(
    graphql`
      fragment SupportThreadRow_thread on SupportThread {
        id
        status
        lastMessageAt
        unreadCount
        isStaffOnline
        lastMessage {
          plaintextContent
          author {
            userId
            name
            isStaff
          }
        }
        members {
          name
          isStaff
        }
        typingAuthors {
          isStaff
        }
      }
    `,
    threadRef
  )
  const {id, status, lastMessageAt, unreadCount, isStaffOnline, lastMessage} = thread
  const staffName = getSupportStaffName(thread.members)
  const isStaffShownOnline = getIsSupportStaffShownOnline(
    isStaffOnline,
    thread.typingAuthors,
    staffName
  )
  const {viewerId} = useAtmosphere()
  const snippet = getSupportLastMessageLine(lastMessage, viewerId)
  return (
    <Link
      id={getNotificationRowElementId(id)}
      to='/notifications'
      search={(prev) => ({...prev, ...getSelectionSearch({kind: 'supportThread', id})})}
      replace={replace}
      aria-current={isSelected ? 'page' : undefined}
      className={getNotificationRowLinkClassName(isSelected)}
    >
      <span className='relative shrink-0'>
        <NotificationAvatar source={{kind: 'parabol'}} className='size-9' />
        {isStaffShownOnline && (
          <SupportOnlineDot
            label={`${staffName} is online`}
            className='-right-px -bottom-px absolute'
          />
        )}
      </span>
      <div className='min-w-0 flex-1'>
        <div className='flex items-center gap-2 text-sm leading-5'>
          <span className='truncate font-semibold'>{getSupportThreadTitle(staffName)}</span>
          <span className='shrink-0 text-fg-secondary'>
            {status === 'resolved' ? 'Resolved' : 'Open'}
          </span>
        </div>
        {snippet && (
          <div className='mt-0.5 truncate text-[13px] text-fg-secondary leading-[18px]'>
            {snippet}
          </div>
        )}
      </div>
      <div className='flex shrink-0 flex-col items-end gap-1 text-fg-secondary text-xs leading-5'>
        <span>{relativeDate(lastMessageAt, {now: new Date(now)})}</span>
        <SupportUnreadCount unreadCount={unreadCount} />
      </div>
    </Link>
  )
}

export default SupportThreadRow
