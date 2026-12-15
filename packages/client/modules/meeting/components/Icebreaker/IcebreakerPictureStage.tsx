import {Button} from '../../../../ui/Button/Button'
import type {CheckInTurn} from './CheckInTurn'
import IcebreakerCaptionInput from './IcebreakerCaptionInput'
import IcebreakerGif from './IcebreakerGif'

interface Props {
  meetingId: string
  speakerTurn: CheckInTurn
  viewerId: string
  onOpenAnswer: () => void
}

// pictures are picked in the drawer's Your answer tab, so the stage shows the one picked and its caption
const IcebreakerPictureStage = ({meetingId, speakerTurn, viewerId, onOpenAnswer}: Props) => {
  const {gif, responseText, preferredName, userId} = speakerTurn
  const isViewerSpeaking = userId === viewerId
  const firstName = preferredName.split(' ')[0]
  if (!gif) {
    return isViewerSpeaking ? (
      <div className='flex flex-col items-center gap-3'>
        <p className='m-0 text-fg-secondary text-sm'>Find a GIF that says it</p>
        <Button variant='primary' size='md' onClick={onOpenAnswer}>
          Find a picture
        </Button>
      </div>
    ) : (
      <p className='m-0 text-fg-secondary text-sm'>{`${firstName} is finding a picture`}</p>
    )
  }
  return (
    <div className='flex w-full max-w-[30rem] flex-col items-center gap-2'>
      <IcebreakerGif gif={gif} alt={responseText || `${firstName}’s picture`} size='stage' />
      {isViewerSpeaking ? (
        <>
          <IcebreakerCaptionInput
            key={gif.url}
            meetingId={meetingId}
            savedCaption={responseText ?? ''}
            isOnStage
          />
          <Button variant='flat' size='sm' onClick={onOpenAnswer}>
            Find another
          </Button>
        </>
      ) : (
        responseText && (
          <p className='m-0 text-center text-base text-fg-primary sm:text-lg'>{responseText}</p>
        )
      )}
    </div>
  )
}

export default IcebreakerPictureStage
