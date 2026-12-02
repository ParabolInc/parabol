import {Link} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {SupportInboxFilterEnum} from '../../../__generated__/SupportInboxPageQuery.graphql'
import type {SupportInboxTabs_inbox$key} from '../../../__generated__/SupportInboxTabs_inbox.graphql'
import {cn} from '../../../ui/cn'

interface Props {
  inbox: SupportInboxTabs_inbox$key
  filter: SupportInboxFilterEnum
}

const SupportInboxTabs = ({inbox: inboxRef, filter: selectedFilter}: Props) => {
  const inbox = useFragment(
    graphql`
      fragment SupportInboxTabs_inbox on SupportInbox {
        openCount
        waitingOnUsCount
      }
    `,
    inboxRef
  )
  const {openCount, waitingOnUsCount} = inbox
  const tabs: {filter: SupportInboxFilterEnum; label: string}[] = [
    {filter: 'open', label: `Open · ${openCount}`},
    {filter: 'waitingOnUs', label: `Waiting on us · ${waitingOnUsCount}`},
    {filter: 'resolved', label: 'Resolved'}
  ]
  return (
    <nav aria-label='Inbox tabs' className='flex gap-4 border-hairline border-b px-4'>
      {tabs.map(({filter, label}) => {
        const isSelected = filter === selectedFilter
        return (
          <Link
            key={filter}
            to='/admin/support'
            search={(prev) => ({...prev, filter})}
            aria-current={isSelected ? 'page' : undefined}
            className={cn(
              '-mb-px border-b-2 py-2 text-sm hover:text-fg-primary focus:text-fg-primary',
              isSelected
                ? 'border-accent-active font-semibold text-fg-primary'
                : 'border-transparent text-fg-secondary'
            )}
          >
            {label}
          </Link>
        )
      })}
    </nav>
  )
}

export default SupportInboxTabs
