import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {SupportThreadPeople_thread$key} from '../../../__generated__/SupportThreadPeople_thread.graphql'
import NotificationAvatar from '../NotificationAvatar'
import getIsSupportCustomerMember from './getIsSupportCustomerMember'
import getSupportPeopleAvatars from './getSupportPeopleAvatars'
import getSupportPeopleLine from './getSupportPeopleLine'
import SupportThreadAddPerson from './SupportThreadAddPerson'

interface Props {
  thread: SupportThreadPeople_thread$key
  viewerId: string
}

const SupportThreadPeople = ({thread: threadRef, viewerId}: Props) => {
  const {id, organization, members} = useFragment(
    graphql`
      fragment SupportThreadPeople_thread on SupportThread {
        id
        organization {
          id
          name
        }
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
  const memberUserIds = members.flatMap(({userId}) => (userId ? [userId] : []))
  return (
    <div className='mt-3 flex flex-wrap items-center gap-2 py-1 text-fg-secondary text-sm'>
      <span className='flex shrink-0 gap-1'>
        {getSupportPeopleAvatars(members, viewerId).map(({userId, name, picture, isStaff}) => (
          <NotificationAvatar
            key={isStaff ? 'staff' : (userId ?? name)}
            source={isStaff ? {kind: 'parabol'} : {kind: 'person', picture}}
            className='size-6 ring-2 ring-surface-card'
          />
        ))}
      </span>
      <span className='min-w-40 flex-1'>{getSupportPeopleLine(members, viewerId)}</span>
      {getIsSupportCustomerMember(members, viewerId) && (
        <SupportThreadAddPerson
          threadId={id}
          orgId={organization.id}
          orgName={organization.name}
          memberUserIds={memberUserIds}
        />
      )}
    </div>
  )
}

export default SupportThreadPeople
