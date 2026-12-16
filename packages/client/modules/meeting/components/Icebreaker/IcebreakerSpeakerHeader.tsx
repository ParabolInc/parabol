import type {ReactNode} from 'react'
import Avatar from '../../../../components/Avatar/Avatar'
import IcebreakerSpeakingRings from './IcebreakerSpeakingRings'

interface Props {
  picture: string
  preferredName: string
  greeting: ReactNode
  isViewerSpeaking: boolean
  /** while someone answers a plain question out loud, rings ripple out from their picture */
  isTalking: boolean
}

// whose turn it is comes first, above the question, as the Icebreaker has always shown it
const IcebreakerSpeakerHeader = (props: Props) => {
  const {picture, preferredName, greeting, isViewerSpeaking, isTalking} = props
  return (
    <div className='flex flex-col items-center gap-3'>
      <div className='relative'>
        {isTalking && <IcebreakerSpeakingRings />}
        <Avatar
          picture={picture}
          alt={preferredName}
          className='h-20 sidebar-left:h-24 sidebar-left:w-24 w-20'
        />
      </div>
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
}

export default IcebreakerSpeakerHeader
