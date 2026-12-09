import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {SupportThreadPeople_thread$key} from '../../../__generated__/SupportThreadPeople_thread.graphql'
import {cn} from '../../../ui/cn'
import NotificationAvatar from '../NotificationAvatar'
import getSupportPeopleLine from './getSupportPeopleLine'

interface Props {
  thread: SupportThreadPeople_thread$key
  viewerId: string
}

const SupportThreadPeople = ({thread: threadRef, viewerId}: Props) => {
  const {members} = useFragment(
    graphql`
      fragment SupportThreadPeople_thread on SupportThread {
        members {
          userId
          name
          picture
          isStaff
        }
      }
    `,
    threadRef
  )
  return (
    <div className='mt-3 flex items-center gap-2 py-1 text-fg-secondary text-sm'>
      <span className='flex shrink-0'>
        {members.slice(0, 2).map(({userId, name, picture, isStaff}, index) => (
          <NotificationAvatar
            key={userId ?? name}
            source={isStaff ? {kind: 'parabol'} : {kind: 'person', picture}}
            className={cn('size-6 ring-2 ring-surface-card', index > 0 && '-ml-0.5')}
          />
        ))}
      </span>
      <span className='min-w-0 flex-1'>{getSupportPeopleLine(members, viewerId)}</span>
    </div>
  )
}

export default SupportThreadPeople
