import {Button} from '../../../../ui/Button/Button'
import type {CheckInTurn} from './CheckInTurn'
import IcebreakerAnswerCard from './IcebreakerAnswerCard'
import IcebreakerPolaroid from './IcebreakerPolaroid'

interface Props {
  speakerTurn: CheckInTurn
  viewerId: string
  onOpenAnswer: () => void
}

// pictures are picked and captioned in Your answer, so the stage shows the one picked, captioned like a photo
const IcebreakerPictureStage = ({speakerTurn, viewerId, onOpenAnswer}: Props) => {
  const {gif, responseText, preferredName, userId} = speakerTurn
  const isViewerSpeaking = userId === viewerId
  const firstName = preferredName.split(' ')[0]
  if (!gif) {
    return (
      <IcebreakerAnswerCard className='max-w-[30rem]'>
        <div className='flex flex-col items-center gap-3 py-6'>
          {isViewerSpeaking ? (
            <>
              <p className='m-0 text-fg-secondary text-sm'>
                Your picture shows up here for everyone
              </p>
              <Button variant='primary' size='md' onClick={onOpenAnswer}>
                Find a picture
              </Button>
            </>
          ) : (
            <p className='m-0 text-fg-secondary text-sm'>{`${firstName} is finding a picture`}</p>
          )}
        </div>
      </IcebreakerAnswerCard>
    )
  }
  return (
    <div className='flex w-full flex-col items-center gap-4'>
      <IcebreakerPolaroid
        gif={gif}
        caption={responseText}
        alt={responseText || `${firstName}’s picture`}
      />
      {isViewerSpeaking && (
        <Button variant='flat' size='sm' onClick={onOpenAnswer}>
          Find another
        </Button>
      )}
    </div>
  )
}

export default IcebreakerPictureStage
