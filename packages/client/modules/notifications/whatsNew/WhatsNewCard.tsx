import {Link} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {WhatsNewCard_whatsNewEntry$key} from '../../../__generated__/WhatsNewCard_whatsNewEntry.graphql'
import {cn} from '../../../ui/cn'
import focusOutlineClassName from '../../../ui/focusOutlineClassName'
import {AutoAwesome} from '../../../ui/icons'
import pickedRowClassName from '../../../ui/pickedRowClassName'
import relativeDate from '../../../utils/date/relativeDate'
import getNotificationRowElementId from '../getNotificationRowElementId'
import getSelectionSearch from '../getSelectionSearch'
import unreadDotClassName from '../unreadDotClassName'
import whatsNewKickerClassName from './whatsNewKickerClassName'

interface Props {
  whatsNewEntry: WhatsNewCard_whatsNewEntry$key
  isSelected: boolean
  isHeldRead: boolean
  now: number
  replace: boolean
}

const WhatsNewCard = (props: Props) => {
  const {whatsNewEntry: whatsNewEntryRef, isSelected, isHeldRead, now, replace} = props
  const whatsNewEntry = useFragment(
    graphql`
      fragment WhatsNewCard_whatsNewEntry on WhatsNewEntry {
        id
        title
        body
        thumbnailUrl
        createdAt
      }
    `,
    whatsNewEntryRef
  )
  const {id, title, body, thumbnailUrl, createdAt} = whatsNewEntry
  return (
    <Link
      id={getNotificationRowElementId(id)}
      to='/notifications'
      search={(prev) => ({...prev, ...getSelectionSearch({kind: 'whatsNew', id})})}
      replace={replace}
      aria-current={isSelected ? 'page' : undefined}
      className={cn(
        'relative mx-3 mt-1 mb-2 flex w-[calc(100%-24px)] overflow-hidden rounded-md border border-hairline bg-surface-card text-left text-fg-primary hover:text-fg-primary focus:text-fg-primary',
        focusOutlineClassName,
        isSelected ? [pickedRowClassName, 'border-hairline-strong'] : 'hover:bg-surface-hover'
      )}
    >
      {!isHeldRead && <span className='sr-only'>Unread</span>}
      <div className='flex min-w-0 flex-1 flex-col gap-0.5 py-2.5 pr-7 pl-3'>
        <p className={cn(whatsNewKickerClassName, 'm-0 flex items-center gap-1')}>
          <AutoAwesome className='size-3.5' />
          {`What’s new · ${relativeDate(createdAt, {now: new Date(now)})}`}
        </p>
        <p className='m-0 truncate font-semibold text-sm leading-5'>{title}</p>
        <p className='m-0 line-clamp-2 text-fg-secondary text-xs leading-4'>{body[0]}</p>
      </div>
      <div className='relative w-26 shrink-0'>
        <img src={thumbnailUrl} alt='' className='absolute inset-0 size-full object-cover' />
      </div>
      <div
        className={cn('absolute top-3 right-29', unreadDotClassName, isHeldRead && 'invisible')}
      />
    </Link>
  )
}

export default WhatsNewCard
