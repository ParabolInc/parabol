import {Button} from '../../../../ui/Button/Button'
import IcebreakerAnswerCard from './IcebreakerAnswerCard'
import IcebreakerPolaroid from './IcebreakerPolaroid'
import type {IcebreakerTurn} from './IcebreakerTurn'

interface Props {
  speakerTurn: IcebreakerTurn
  viewerId: string
  onOpenAnswer: () => void
}

// pictures are picked and captioned in Your answer, so the stage shows the one picked, captioned like a photo
const IcebreakerPictureStage = ({speakerTurn, viewerId, onOpenAnswer}: Props) => {
  const {gifUrl, responseText, preferredName, userId} = speakerTurn
  const isViewerSpeaking = userId === viewerId
  const firstName = preferredName.split(' ')[0]
  if (!gifUrl) {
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
        gifUrl={gifUrl}
        caption={responseText}
        alt={responseText || `${firstName}’s picture`}
      />
    </div>
  )
}

export default IcebreakerPictureStage
