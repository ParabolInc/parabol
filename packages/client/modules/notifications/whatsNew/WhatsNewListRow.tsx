import {Link} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {WhatsNewListRow_whatsNewEntry$key} from '../../../__generated__/WhatsNewListRow_whatsNewEntry.graphql'
import relativeDate from '../../../utils/date/relativeDate'
import getNotificationRowElementId from '../getNotificationRowElementId'
import getNotificationRowLinkClassName from '../getNotificationRowLinkClassName'
import getSelectionSearch from '../getSelectionSearch'
import getHistoryRowTime from '../history/getHistoryRowTime'
import NotificationRowMeta from '../NotificationRowMeta'
import notificationsPagePathByList from '../notificationsPagePathByList'
import WhatsNewAvatar from './WhatsNewAvatar'

interface Props {
  whatsNewEntry: WhatsNewListRow_whatsNewEntry$key
  isSelected: boolean
  now: number
  replace: boolean
  list?: 'inbox' | 'history'
}

const WhatsNewListRow = (props: Props) => {
  const {whatsNewEntry: whatsNewEntryRef, isSelected, now, replace, list = 'inbox'} = props
  const whatsNewEntry = useFragment(
    graphql`
      fragment WhatsNewListRow_whatsNewEntry on WhatsNewEntry {
        id
        title
        createdAt
      }
    `,
    whatsNewEntryRef
  )
  const {id, title, createdAt} = whatsNewEntry
  const isInbox = list === 'inbox'
  const time = isInbox
    ? relativeDate(createdAt, {now: new Date(now)})
    : getHistoryRowTime(createdAt, now)
  return (
    <Link
      id={getNotificationRowElementId(id)}
      to={notificationsPagePathByList[list]}
      search={(prev) => ({...prev, ...getSelectionSearch({kind: 'whatsNew', id})})}
      replace={replace}
      aria-current={isSelected ? 'page' : undefined}
      className={getNotificationRowLinkClassName(isSelected)}
    >
      <WhatsNewAvatar />
      <div className='min-w-0 flex-1'>
        <div className='wrap-break-word text-sm leading-5'>
          <b>New:</b> {title}
        </div>
        <NotificationRowMeta time={time} place='What’s new' action={null} />
      </div>
      {isInbox && <div aria-hidden className='size-2 shrink-0' />}
    </Link>
  )
}

export default WhatsNewListRow
