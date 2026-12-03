import {Avatar} from '../../ui/Avatar/Avatar'
import {AvatarFallback} from '../../ui/Avatar/AvatarFallback'
import {AvatarImage} from '../../ui/Avatar/AvatarImage'
import {cn} from '../../ui/cn'

interface Props {
  picture?: string | null
  fallbackImage: string
  className?: string
}

const DecorativeAvatar = ({picture, fallbackImage, className}: Props) => (
  <Avatar aria-hidden className={cn('size-8', className)}>
    <AvatarImage src={picture || fallbackImage} alt='' />
    <AvatarFallback delayMs={200}>
      <img src={fallbackImage} alt='' className='size-full' />
    </AvatarFallback>
  </Avatar>
)

export default DecorativeAvatar
