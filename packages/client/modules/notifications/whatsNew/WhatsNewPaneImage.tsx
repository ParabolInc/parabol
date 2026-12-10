import {cn} from '../../../ui/cn'
import focusOutlineClassName from '../../../ui/focusOutlineClassName'
import {PlayArrow} from '../../../ui/icons'
import {meetingTypeToBgClass} from '../../../utils/meetings/lookups'

interface Props {
  imageUrl: string
  imageAlt: string
  media: {url: string; label: string} | null
}

const WhatsNewPaneImage = ({imageUrl, imageAlt, media}: Props) => (
  <div
    className={cn('relative h-70 overflow-hidden rounded-xl', meetingTypeToBgClass.retrospective)}
  >
    <img
      src={imageUrl}
      alt={imageAlt}
      className='-translate-x-1/2 absolute bottom-0 left-1/2 h-65 max-w-none'
    />
    {media && (
      <a
        href={media.url}
        target='_blank'
        rel='noopener noreferrer'
        aria-label={`Play video, ${media.label}`}
        className={cn(
          'absolute right-3 bottom-3 flex items-center gap-1 rounded-md bg-black/60 px-2 py-1 font-semibold text-white text-xs no-underline',
          focusOutlineClassName
        )}
      >
        <PlayArrow className='size-4' />
        {media.label}
      </a>
    )}
  </div>
)

export default WhatsNewPaneImage
