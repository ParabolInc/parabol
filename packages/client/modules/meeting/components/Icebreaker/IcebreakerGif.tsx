import {cn} from '../../../../ui/cn'

interface Props {
  gifUrl: string
  alt: string
  size: 'stage' | 'panel'
}

// Leave room for the caption and reaction row on shorter screens.
const IcebreakerGif = ({gifUrl, alt, size}: Props) => (
  <img
    src={gifUrl}
    alt={alt}
    className={cn(
      'block h-auto w-auto max-w-full rounded-md',
      size === 'panel' ? 'max-h-56' : 'max-h-[clamp(170px,100dvh_-_730px,288px)]'
    )}
  />
)

export default IcebreakerGif
