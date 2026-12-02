import type {OrgUserRole} from '../../../__generated__/StaffThreadHeader_thread.graphql'
import InviteeAvatar from '../../../components/InviteeField/InviteeAvatar'
import {OrgUserRoleLabel} from '../../../types/constEnums'

interface Props {
  name: string
  picture: string
  email: string | null
  orgRole: OrgUserRole | null
}

const SupportThreadPersonRow = ({name, picture, email, orgRole}: Props) => {
  const detail = [orgRole && OrgUserRoleLabel[orgRole], email].filter(Boolean).join(' · ')
  return (
    <div className='flex items-start gap-3'>
      <span aria-hidden className='shrink-0'>
        <InviteeAvatar name={name} picture={picture} className='size-8 text-xs' />
      </span>
      <div className='flex min-w-0 flex-1 flex-col text-sm'>
        <span className='wrap-anywhere font-semibold text-fg-primary'>{name}</span>
        {detail && <span className='wrap-anywhere text-fg-secondary text-xs'>{detail}</span>}
      </div>
    </div>
  )
}

export default SupportThreadPersonRow
