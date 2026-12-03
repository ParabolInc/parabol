import DecorativeAvatar from '../../components/Avatar/DecorativeAvatar'
import anonymousAvatar from '../../styles/theme/images/anonymous-avatar.svg'
import defaultOrgAvatar from '../../styles/theme/images/avatar-organization.svg'
import defaultUserAvatar from '../../styles/theme/images/avatar-user.svg'
import parabolMark from '../../styles/theme/images/brand/mark-color.svg'
import {cn} from '../../ui/cn'
import type {NotificationAvatarSource} from './content/NotificationContent'

interface Props {
  source: NotificationAvatarSource
  className?: string
}

const appearanceByKind: Record<
  NotificationAvatarSource['kind'],
  {fallbackImage: string; frameClassName?: string}
> = {
  person: {fallbackImage: defaultUserAvatar},
  anonymous: {fallbackImage: anonymousAvatar},
  parabol: {
    fallbackImage: parabolMark,
    frameClassName: 'border border-hairline-strong bg-white p-0.5'
  },
  organization: {fallbackImage: defaultOrgAvatar}
}

const NotificationAvatar = ({source, className}: Props) => {
  const {fallbackImage, frameClassName} = appearanceByKind[source.kind]
  return (
    <DecorativeAvatar
      picture={'picture' in source ? source.picture : null}
      fallbackImage={fallbackImage}
      className={cn(frameClassName, className)}
    />
  )
}

export default NotificationAvatar
