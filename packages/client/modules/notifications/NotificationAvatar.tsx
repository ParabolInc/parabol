import OrgAvatar from '../../components/OrgAvatar'
import anonymousAvatar from '../../styles/theme/images/anonymous-avatar.svg'
import defaultUserAvatar from '../../styles/theme/images/avatar-user.svg'
import parabolMark from '../../styles/theme/images/brand/mark-color.svg'
import {Avatar} from '../../ui/Avatar/Avatar'
import {AvatarFallback} from '../../ui/Avatar/AvatarFallback'
import {AvatarImage} from '../../ui/Avatar/AvatarImage'
import {cn} from '../../ui/cn'
import type {NotificationAvatarSource} from './content/NotificationContent'

interface Props {
  source: NotificationAvatarSource
  className?: string
}

const fallbackImages = {
  person: defaultUserAvatar,
  anonymous: anonymousAvatar,
  parabol: parabolMark
}

const NotificationAvatar = ({source, className}: Props) => {
  if (source.kind === 'organization') {
    return <OrgAvatar picture={source.picture} className={className} />
  }
  const fallbackImage = fallbackImages[source.kind]
  const image = source.kind === 'person' && source.picture ? source.picture : fallbackImage
  return (
    <Avatar
      aria-hidden
      className={cn(
        'size-8',
        source.kind === 'parabol' && 'border border-hairline-strong bg-white p-0.5',
        className
      )}
    >
      <AvatarImage src={image} alt='' />
      <AvatarFallback delayMs={200}>
        <img src={fallbackImage} alt='' className='size-full' />
      </AvatarFallback>
    </Avatar>
  )
}

export default NotificationAvatar
