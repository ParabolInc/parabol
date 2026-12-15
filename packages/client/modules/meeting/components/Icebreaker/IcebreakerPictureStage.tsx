import type {ReactNode} from 'react'
import type {CheckInTurn} from './CheckInTurn'
import IcebreakerGif from './IcebreakerGif'
import IcebreakerGifPicker from './IcebreakerGifPicker'
import IcebreakerLineInput from './IcebreakerLineInput'

interface Props {
  meetingId: string
  speakerTurn: CheckInTurn
  viewerId: string
  header: ReactNode
}

const IcebreakerPictureStage = ({meetingId, speakerTurn, viewerId, header}: Props) => {
  const {gif, responseText, preferredName, userId} = speakerTurn
  const firstName = preferredName.split(' ')[0]
  if (userId === viewerId) {
    return (
      <div className='flex w-full max-w-[30rem] flex-col items-center gap-3'>
        {header}
        <p className='m-0 text-fg-secondary text-sm'>
          {gif ? 'Show everyone your picture and tell them why' : 'Find a GIF that says it'}
        </p>
        <IcebreakerGifPicker meetingId={meetingId} savedGif={gif} size='stage' />
        <IcebreakerLineInput
          meetingId={meetingId}
          field='text'
          label='In your words (optional)'
          savedWords={responseText ?? ''}
          maxLength={500}
        />
      </div>
    )
  }
  return (
    <div className='flex w-full flex-col items-center gap-3'>
      {header}
      {gif ? (
        <IcebreakerGif gif={gif} size='stage' />
      ) : (
        <p className='m-0 text-fg-secondary text-sm'>{`${firstName} is finding a picture`}</p>
      )}
      {responseText && (
        <p className='m-0 max-w-[30rem] text-center text-base text-fg-primary italic'>
          {`“${responseText}”`}
        </p>
      )}
    </div>
  )
}

export default IcebreakerPictureStage
