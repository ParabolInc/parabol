import type {ReactNode} from 'react'
import Avatar from '../../../../components/Avatar/Avatar'

interface Props {
  picture: string
  preferredName: string
  greeting: ReactNode
  isViewerSpeaking: boolean
}

// whose turn it is comes first, above the question, as the Icebreaker has always shown it
const IcebreakerSpeakerHeader = ({picture, preferredName, greeting, isViewerSpeaking}: Props) => (
  <div className='flex flex-col items-center gap-3'>
    <Avatar
      picture={picture}
      alt={preferredName}
      className='h-20 sidebar-left:h-24 sidebar-left:w-24 w-20'
    />
    <div className='flex flex-wrap items-center justify-center gap-x-3 gap-y-1'>
      {greeting}
      {isViewerSpeaking && (
        <span className='rounded-full bg-grape-700 px-2 py-0.5 font-semibold text-white text-xs'>
          Your turn
        </span>
      )}
    </div>
  </div>
)

export default IcebreakerSpeakerHeader
