import {Link} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {SupportInboxRow_thread$key} from '../../../__generated__/SupportInboxRow_thread.graphql'
import defaultOrgAvatar from '../../../styles/theme/images/avatar-organization.svg'
import {Avatar} from '../../../ui/Avatar/Avatar'
import {AvatarFallback} from '../../../ui/Avatar/AvatarFallback'
import {AvatarImage} from '../../../ui/Avatar/AvatarImage'
import {cn} from '../../../ui/cn'
import formatSupportInboxAge from './formatSupportInboxAge'
import getSupportThreadPerson from './getSupportThreadPerson'
import getSupportThreadStatusLabel from './getSupportThreadStatusLabel'
import getSupportTierLabel from './getSupportTierLabel'

interface Props {
  thread: SupportInboxRow_thread$key
  isSelected: boolean
}

const SupportInboxRow = ({thread: threadRef, isSelected}: Props) => {
  const thread = useFragment(
    graphql`
      fragment SupportInboxRow_thread on SupportThread {
        id
        subject
        status
        isStaffStarted
        lastMessageAt
        organization {
          id
          name
          picture
          tier
          billingTier
        }
        startedBy {
          name
        }
        lastMessage {
          author {
            isStaff
          }
        }
      }
    `,
    threadRef
  )
  const {id, subject, isStaffStarted, lastMessageAt, organization} = thread
  const {name: orgName, picture: orgPicture, tier, billingTier} = organization
  const person = getSupportThreadPerson(thread)
  const statusLabel = getSupportThreadStatusLabel(thread)
  return (
    <Link
      to='/admin/support/$threadId'
      params={{threadId: id}}
      search={true}
      aria-current={isSelected ? 'page' : undefined}
      className={cn(
        'flex gap-3 border-hairline border-b px-4 py-3 text-fg-primary hover:text-fg-primary focus:text-fg-primary',
        isSelected
          ? 'bg-surface-row-picked shadow-[inset_3px_0_0_var(--color-accent-active)]'
          : 'hover:bg-surface-hover'
      )}
    >
      <Avatar aria-hidden className='size-8'>
        <AvatarImage src={orgPicture || defaultOrgAvatar} alt='' />
        <AvatarFallback delayMs={200}>
          <img src={defaultOrgAvatar} alt='' className='size-full' />
        </AvatarFallback>
      </Avatar>
      <div className='flex min-w-0 flex-1 flex-col gap-0.5 text-sm'>
        <div className='flex items-baseline gap-2'>
          <span className='flex-1 truncate font-semibold text-fg-primary'>{orgName}</span>
          <span className='shrink-0 text-fg-secondary text-xs'>
            {formatSupportInboxAge(lastMessageAt, new Date())}
          </span>
        </div>
        <span className='flex min-w-0 text-fg-secondary'>
          <span className='min-w-0 truncate'>{person.name}</span>
          <span className='shrink-0 whitespace-pre'>
            {` · ${getSupportTierLabel({tier, billingTier})}`}
          </span>
        </span>
        <span className='truncate text-fg-primary'>{subject}</span>
        <span className='flex gap-2 text-xs'>
          <span
            className={
              statusLabel === 'Waiting on us'
                ? 'font-semibold text-fg-primary'
                : 'text-fg-secondary'
            }
          >
            {statusLabel}
          </span>
          {isStaffStarted && <span className='text-fg-secondary'>Started by us</span>}
        </span>
      </div>
    </Link>
  )
}

export default SupportInboxRow
