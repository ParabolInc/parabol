import defaultOrgAvatar from '../../../styles/theme/images/avatar-organization.svg'
import {Avatar} from '../../../ui/Avatar/Avatar'
import {AvatarFallback} from '../../../ui/Avatar/AvatarFallback'
import {AvatarImage} from '../../../ui/Avatar/AvatarImage'
import {cn} from '../../../ui/cn'

interface Props {
  picture?: string | null
  className?: string
}

const SupportOrgAvatar = ({picture, className}: Props) => (
  <Avatar aria-hidden className={cn('size-8', className)}>
    <AvatarImage src={picture || defaultOrgAvatar} alt='' />
    <AvatarFallback delayMs={200}>
      <img src={defaultOrgAvatar} alt='' className='size-full' />
    </AvatarFallback>
  </Avatar>
)

export default SupportOrgAvatar
