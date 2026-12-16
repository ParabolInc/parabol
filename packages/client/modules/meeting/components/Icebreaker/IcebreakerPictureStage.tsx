import {Button} from '../../../../ui/Button/Button'
import {cn} from '../../../../ui/cn'
import type {CheckInTurn} from './CheckInTurn'
import IcebreakerAnswerCard from './IcebreakerAnswerCard'
import IcebreakerBubbleComposer from './IcebreakerBubbleComposer'
import IcebreakerGif from './IcebreakerGif'
import IcebreakerSpeechBubble from './IcebreakerSpeechBubble'

interface Props {
  meetingId: string
  speakerTurn: CheckInTurn
  viewerId: string
  onOpenAnswer: () => void
}

// pictures are picked in the drawer's Your answer tab, so the stage shows the one picked and its caption
const IcebreakerPictureStage = (props: Props) => {
  const {meetingId, speakerTurn, viewerId, onOpenAnswer} = props
  const {gif, responseText, preferredName, picture, userId} = speakerTurn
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
    <div className='flex w-full flex-col items-center gap-2'>
      <IcebreakerAnswerCard
        className={cn(
          'max-w-[30rem]',
          !responseText && !isViewerSpeaking && 'w-auto min-w-[min(100%,24rem)]'
        )}
      >
        <div className='flex justify-center'>
          <IcebreakerGif gif={gif} alt={responseText || `${firstName}’s picture`} size='stage' />
        </div>
        {isViewerSpeaking ? (
          <IcebreakerBubbleComposer
            key={gif.url}
            meetingId={meetingId}
            savedWords={responseText ?? ''}
            picture={picture}
            preferredName={preferredName}
            placeholder='Add your own caption'
            maxLength={500}
            sentNote='Everyone sees this'
          />
        ) : (
          responseText && (
            <IcebreakerSpeechBubble
              picture={picture}
              preferredName={preferredName}
              words={responseText}
            />
          )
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
