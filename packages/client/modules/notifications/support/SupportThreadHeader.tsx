import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {SupportThreadHeader_thread$key} from '../../../__generated__/SupportThreadHeader_thread.graphql'
import {Check} from '../../../ui/icons'
import SupportThreadStatusButton from '../../admin/support/SupportThreadStatusButton'
import formatSupportDate from '../../support/formatSupportDate'
import getIsSupportStaffShownOnline from './getIsSupportStaffShownOnline'
import getSupportStaffName from './getSupportStaffName'
import SupportOnlineDot from './SupportOnlineDot'
import SupportPaneHeader from './SupportPaneHeader'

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
  const isResolved = status === 'resolved'
  const staffName = getSupportStaffName(members)
  const isStaffShownOnline = getIsSupportStaffShownOnline(isStaffOnline, typingAuthors, staffName)
  const resolvedDate = resolvedAt
    ? ` · resolved ${formatSupportDate(new Date(resolvedAt), new Date())}`
    : ''
  return (
    <SupportPaneHeader
      title={isResolved ? subject : 'Parabol Support'}
      subtitle={
        isResolved ? (
          `With Parabol Support${resolvedDate}`
        ) : isStaffShownOnline ? (
          <>
            <SupportOnlineDot />
            {`${staffName} is online · usually replies in a few minutes`}
          </>
        ) : (
          'Parabol Support usually replies in under 24 hours'
        )
      }
    >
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
    </SupportPaneHeader>
  )
}

export default SupportThreadHeader
