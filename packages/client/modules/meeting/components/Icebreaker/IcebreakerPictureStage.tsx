import type {ReactNode} from 'react'
import {Button} from '../../../../ui/Button/Button'
import type {CheckInTurn} from './CheckInTurn'
import IcebreakerAnswerCard from './IcebreakerAnswerCard'
import IcebreakerCaptionInput from './IcebreakerCaptionInput'
import IcebreakerGif from './IcebreakerGif'

interface Props {
  meetingId: string
  speakerTurn: CheckInTurn
  viewerId: string
  reactions: ReactNode
  onOpenAnswer: () => void
}

// pictures are picked in the drawer's Your answer tab, so the stage shows the one picked and its caption
const IcebreakerPictureStage = (props: Props) => {
  const {meetingId, speakerTurn, viewerId, reactions, onOpenAnswer} = props
  const {gif, responseText, preferredName, userId} = speakerTurn
  const isViewerSpeaking = userId === viewerId
  const firstName = preferredName.split(' ')[0]
  if (!gif) {
    return (
      <IcebreakerAnswerCard reactions={reactions} className='max-w-[30rem]'>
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
    <div className='flex w-full flex-col items-center gap-2'>
      <IcebreakerAnswerCard
        reactions={reactions}
        className='w-auto min-w-[min(100%,24rem)] max-w-[30rem]'
      >
        <div className='flex justify-center'>
          <IcebreakerGif gif={gif} alt={responseText || `${firstName}’s picture`} size='stage' />
        </div>
        {isViewerSpeaking ? (
          <IcebreakerCaptionInput
            key={gif.url}
            meetingId={meetingId}
            savedCaption={responseText ?? ''}
            isOnStage
          />
        ) : (
          responseText && <p className='m-0 px-1 text-base text-fg-primary'>{responseText}</p>
        )}
      </IcebreakerAnswerCard>
      {isViewerSpeaking && (
        <Button variant='flat' size='sm' onClick={onOpenAnswer}>
          Find another
        </Button>
      )}
    </div>
  )
}

export default IcebreakerPictureStage
