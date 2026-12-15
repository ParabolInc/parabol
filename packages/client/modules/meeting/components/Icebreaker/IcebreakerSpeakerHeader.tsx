import type {ReactNode} from 'react'
import Avatar from '../../../../components/Avatar/Avatar'

interface Props {
  picture: string
  preferredName: string
  greeting: ReactNode
  isViewerSpeaking: boolean
}

const IcebreakerSpeakerHeader = ({picture, preferredName, greeting, isViewerSpeaking}: Props) => (
  <div className='flex flex-wrap items-center justify-center gap-x-3 gap-y-1'>
    <Avatar picture={picture} alt={preferredName} className='h-10 w-10' />
    {greeting}
    {isViewerSpeaking && (
      <span className='rounded-full bg-grape-700 px-2 py-0.5 font-semibold text-white text-xs'>
        Your turn
      </span>
    )}
  </div>
)

export default IcebreakerSpeakerHeader
