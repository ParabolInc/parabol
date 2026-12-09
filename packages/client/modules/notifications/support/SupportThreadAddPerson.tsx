import useAddSupportThreadMemberMutation from '../../../mutations/useAddSupportThreadMemberMutation'
import {Button} from '../../../ui/Button/Button'
import {cn} from '../../../ui/cn'
import focusOutlineClassName from '../../../ui/focusOutlineClassName'
import {PersonAdd} from '../../../ui/icons'
import {Menu} from '../../../ui/Menu/Menu'
import {MenuContent} from '../../../ui/Menu/MenuContent'
import AddSupportPersonMenuRoot from '../../admin/support/AddSupportPersonMenuRoot'

interface Props {
  threadId: string
  orgId: string
  orgName: string
  memberUserIds: readonly string[]
}

const SupportThreadAddPerson = ({threadId, orgId, orgName, memberUserIds}: Props) => {
  const [addMember] = useAddSupportThreadMemberMutation()
  return (
    <Menu
      trigger={
        <Button
          variant='flat'
          size='sm'
          className={cn('gap-1.5 font-medium text-fg-primary', focusOutlineClassName)}
        >
          <PersonAdd className='text-lg' />
          {`Add someone from ${orgName}`}
        </Button>
      }
    >
      <MenuContent align='end'>
        <AddSupportPersonMenuRoot
          orgId={orgId}
          memberUserIds={memberUserIds}
          onAdd={(userId) => addMember({variables: {threadId, userId}})}
        />
      </MenuContent>
    </Menu>
  )
}

export default SupportThreadAddPerson
