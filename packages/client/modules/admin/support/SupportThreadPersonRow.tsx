import type {OrgUserRole} from '../../../__generated__/StaffThreadHeader_thread.graphql'
import {initials} from '../../../shared/initials'
import {Avatar} from '../../../ui/Avatar/Avatar'
import {AvatarFallback} from '../../../ui/Avatar/AvatarFallback'
import {AvatarImage} from '../../../ui/Avatar/AvatarImage'
import getSupportRoleLabel from './getSupportRoleLabel'

interface Props {
  name: string
  picture: string
  email: string | null
  orgRole: OrgUserRole | null
}

const SupportThreadPersonRow = ({name, picture, email, orgRole}: Props) => {
  const detail = [getSupportRoleLabel(orgRole), email].filter(Boolean).join(' · ')
  return (
    <div className='flex items-start gap-3'>
      <Avatar aria-hidden className='size-8'>
        <AvatarImage src={picture} alt='' />
        <AvatarFallback className='font-semibold text-fg-primary text-xs'>
          {initials(name)}
        </AvatarFallback>
      </Avatar>
      <div className='flex min-w-0 flex-1 flex-col text-sm'>
        <span className='wrap-anywhere font-semibold text-fg-primary'>{name}</span>
        {detail && <span className='wrap-anywhere text-fg-secondary text-xs'>{detail}</span>}
      </div>
    </div>
  )
}

export default SupportThreadPersonRow
