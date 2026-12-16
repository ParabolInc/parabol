import Avatar from '../../../../components/Avatar/Avatar'
import {cn} from '../../../../ui/cn'

interface Props {
  picture: string
  preferredName: string
  words: string
  className?: string
}

// a person's own words beside their face, so it reads as them saying it
const IcebreakerSpeechBubble = ({picture, preferredName, words, className}: Props) => (
  <div className={cn('flex w-full items-end gap-2', className)}>
    <Avatar picture={picture} alt={preferredName} className='h-8 w-8 shrink-0' />
    <p className='wrap-break-word m-0 min-w-0 rounded-[18px_18px_18px_6px] bg-grape-700 px-4 py-2.5 text-base text-white leading-6 sm:text-lg sm:leading-[26px]'>
      {words}
    </p>
  </div>
)

export default IcebreakerSpeechBubble
