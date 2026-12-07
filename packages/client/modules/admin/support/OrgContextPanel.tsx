import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {OrgContextPanel_thread$key} from '../../../__generated__/OrgContextPanel_thread.graphql'
import OrgAvatar from '../../../components/OrgAvatar'
import TierTag from '../../../components/Tag/TierTag'
import useAddSupportThreadMemberMutation from '../../../mutations/useAddSupportThreadMemberMutation'
import {Button} from '../../../ui/Button/Button'
import {cn} from '../../../ui/cn'
import focusOutlineClassName from '../../../ui/focusOutlineClassName'
import {Menu} from '../../../ui/Menu/Menu'
import {MenuContent} from '../../../ui/Menu/MenuContent'
import AddSupportPersonMenuRoot from './AddSupportPersonMenuRoot'
import SupportThreadPersonRow from './SupportThreadPersonRow'

interface Props {
  thread: OrgContextPanel_thread$key
}

const OrgContextPanel = ({thread: threadRef}: Props) => {
  const thread = useFragment(
    graphql`
      fragment OrgContextPanel_thread on SupportThread {
        id
        organization {
          id
          name
          picture
          tier
          billingTier
        }
        members {
          userId
          name
          picture
          email
          orgRole
          isStaff
        }
      }
    `,
    threadRef
  )
  const {id: threadId, organization, members} = thread
  const {id: orgId, name: orgName, picture: orgPicture, tier, billingTier} = organization
  const [addMember] = useAddSupportThreadMemberMutation()
  const customerMembers = members.filter(({isStaff}) => !isStaff)
  const memberUserIds = members.flatMap(({userId}) => (userId ? [userId] : []))
  return (
    <aside
      aria-label='Organization and people'
      className='flex shrink-0 flex-col gap-5 border-hairline border-t p-4 lg:w-70 lg:overflow-y-auto lg:border-t-0 lg:border-l'
    >
      <section className='flex flex-col gap-3'>
        <h3 className='m-0 font-semibold text-fg-secondary text-xs'>Organization</h3>
        <div className='flex items-center gap-3'>
          <OrgAvatar picture={orgPicture} />
          <div className='flex min-w-0 flex-1 flex-col text-sm'>
            <span className='wrap-anywhere font-semibold text-fg-primary'>{orgName}</span>
            <TierTag tier={tier} billingTier={billingTier} className='ml-0 self-start' />
          </div>
        </div>
      </section>
      <section className='flex flex-col gap-3'>
        <h3 className='m-0 font-semibold text-fg-secondary text-xs'>People in this thread</h3>
        <ul className='m-0 flex list-none flex-col gap-3 p-0'>
          {customerMembers.map(({userId, name, picture, email, orgRole}) => (
            <li key={userId ?? name}>
              <SupportThreadPersonRow
                name={name}
                picture={picture}
                email={email ?? null}
                orgRole={orgRole ?? null}
              />
            </li>
          ))}
        </ul>
        <Menu
          trigger={
            <Button
              variant='link'
              size='sm'
              className={cn(
                '-ml-1.5 h-auto min-h-7 self-start whitespace-normal px-1.5 py-1 text-left text-accent-strong focus-visible:ring-0',
                focusOutlineClassName
              )}
            >
              {`Add someone from ${orgName}`}
            </Button>
          }
        >
          <MenuContent align='start'>
            <AddSupportPersonMenuRoot
              orgId={orgId}
              memberUserIds={memberUserIds}
              onAdd={(userId) => addMember({variables: {threadId, userId}})}
            />
          </MenuContent>
        </Menu>
      </section>
    </aside>
  )
}

export default OrgContextPanel
