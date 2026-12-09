import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {SupportThreadHeader_thread$key} from '../../../__generated__/SupportThreadHeader_thread.graphql'
import {Check} from '../../../ui/icons'
import SupportThreadStatusButton from '../../admin/support/SupportThreadStatusButton'
import formatSupportDate from '../../support/formatSupportDate'
import NotificationAvatar from '../NotificationAvatar'
import useFocusOnNarrowMount from '../useFocusOnNarrowMount'
import getIsSupportStaffShownOnline from './getIsSupportStaffShownOnline'
import getSupportStaffName from './getSupportStaffName'
import SupportOnlineDot from './SupportOnlineDot'

interface Props {
  thread: SupportThreadHeader_thread$key
}

const SupportThreadHeader = ({thread: threadRef}: Props) => {
  const thread = useFragment(
    graphql`
      fragment SupportThreadHeader_thread on SupportThread {
        id
        status
        subject
        resolvedAt
        isStaffOnline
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
  const {id, status, subject, resolvedAt, isStaffOnline, members, typingAuthors} = thread
  const headingRef = useFocusOnNarrowMount<HTMLHeadingElement>()
  const isResolved = status === 'resolved'
  const staffName = getSupportStaffName(members)
  const isStaffShownOnline = getIsSupportStaffShownOnline(isStaffOnline, typingAuthors, staffName)
  const resolvedDate = resolvedAt
    ? ` · resolved ${formatSupportDate(new Date(resolvedAt), new Date(Date.now()))}`
    : ''
  return (
    <header className='-mx-4 sidebar-left:-mx-8 -mt-6 sidebar-left:-mt-8 sticky top-0 z-10 mb-4 flex items-center gap-3 border-hairline border-b bg-surface-card px-4 sidebar-left:px-8 py-3'>
      <NotificationAvatar source={{kind: 'parabol'}} className='size-9 shrink-0' />
      <div className='min-w-0 flex-1'>
        <h2
          ref={headingRef}
          tabIndex={-1}
          className='m-0 truncate font-semibold text-base text-fg-primary leading-[22px] outline-none'
        >
          {isResolved ? subject : 'Parabol Support'}
        </h2>
        <p className='m-0 flex items-center gap-1.5 text-fg-secondary text-xs leading-4'>
          {isResolved ? (
            `With Parabol Support${resolvedDate}`
          ) : isStaffShownOnline ? (
            <>
              <SupportOnlineDot />
              {`${staffName} is online · usually replies in a few minutes`}
            </>
          ) : (
            'Parabol Support usually replies in under 24 hours'
          )}
        </p>
      </div>
      {isResolved ? (
        <span className='flex shrink-0 items-center gap-1 text-fg-secondary text-sm'>
          <Check className='text-base' />
          Resolved
        </span>
      ) : (
        <div className='flex shrink-0 items-center gap-3'>
          <span className='text-fg-secondary text-sm'>Open</span>
          <SupportThreadStatusButton threadId={id} status={status} />
        </div>
      )}
    </header>
  )
}

export default SupportThreadHeader
