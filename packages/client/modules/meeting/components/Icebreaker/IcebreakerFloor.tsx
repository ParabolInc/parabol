import type {NewMeetingCheckInGreeting_checkInGreeting$key} from '../../../../__generated__/NewMeetingCheckInGreeting_checkInGreeting.graphql'
import type {NewMeetingCheckInGreeting_user$key} from '../../../../__generated__/NewMeetingCheckInGreeting_user.graphql'
import NewMeetingCheckInGreeting from '../NewMeetingCheckInGreeting'
import IcebreakerAnswerCard from './IcebreakerAnswerCard'
import IcebreakerPictureStage from './IcebreakerPictureStage'
import IcebreakerQuestionCard from './IcebreakerQuestionCard'
import IcebreakerRestartNotice from './IcebreakerRestartNotice'
import IcebreakerSpeaker from './IcebreakerSpeaker'
import IcebreakerSpeakerHeader from './IcebreakerSpeakerHeader'
import IcebreakerSpectrumStage from './IcebreakerSpectrumStage'
import type {IcebreakerTurn} from './IcebreakerTurn'
import type {IcebreakerCardKind, IcebreakerSpectrum} from './icebreakerCardKinds'

interface Props {
  meetingId: string
  roundId: string
  kind: IcebreakerCardKind
  swapKinds: IcebreakerCardKind[]
  checkInQuestion: string
  spectrum: IcebreakerSpectrum | null | undefined
  isFacilitating: boolean
  facilitatorUserId: string
  turns: IcebreakerTurn[]
  speakerIdx: number
  viewerId: string
  isRoundRestarted: boolean
  /** the speaker shown is the one who has the floor right now, not a finished turn someone went back to */
  isLiveTurn: boolean
  checkInGreetingRef: NewMeetingCheckInGreeting_checkInGreeting$key
  speakerUserRef: NewMeetingCheckInGreeting_user$key
  onOpenAnswer: () => void
}

const IcebreakerFloor = (props: Props) => {
  const {meetingId, kind, swapKinds, checkInQuestion, spectrum, roundId} = props
  const {isFacilitating, facilitatorUserId, turns, speakerIdx, viewerId, isRoundRestarted} = props
  const {isLiveTurn} = props
  const {checkInGreetingRef, speakerUserRef, onOpenAnswer} = props
  const speakerTurn = turns[speakerIdx]
  if (!speakerTurn) return null
  const isViewerSpeaking = speakerTurn.userId === viewerId
  const facilitatorName = turns.find(({userId}) => userId === facilitatorUserId)?.preferredName
  const greeting = (
    <NewMeetingCheckInGreeting
      checkInGreetingRef={checkInGreetingRef}
      userRef={speakerUserRef}
      className='text-xl'
    />
  )
  return (
    // answers grow below the question, so a fixed top, not centering, keeps the speaker and question still
    <div className='mx-auto flex w-full max-w-[44rem] flex-col items-center gap-5 px-4 pt-6 pb-36 md:pt-12'>
      <IcebreakerSpeakerHeader
        picture={speakerTurn.picture}
        preferredName={speakerTurn.preferredName}
        greeting={greeting}
        isViewerSpeaking={isViewerSpeaking}
        isTalking={kind === 'question' && isLiveTurn}
      />
      <IcebreakerQuestionCard
        meetingId={meetingId}
        roundId={roundId}
        kind={kind}
        swapKinds={swapKinds}
        checkInQuestion={checkInQuestion}
        isFacilitating={isFacilitating}
        turns={turns}
        viewerId={viewerId}
      />
      {isRoundRestarted && !isFacilitating && (
        <IcebreakerRestartNotice facilitatorName={facilitatorName ?? 'The facilitator'} />
      )}
      {kind === 'picture' ? (
        <IcebreakerPictureStage
          key={roundId}
          speakerTurn={speakerTurn}
          viewerId={viewerId}
          onOpenAnswer={onOpenAnswer}
        />
      ) : kind === 'spectrum' && spectrum ? (
        <IcebreakerSpectrumStage
          key={roundId}
          meetingId={meetingId}
          roundId={roundId}
          spectrum={spectrum}
          speakerTurn={speakerTurn}
          turns={turns}
          viewerId={viewerId}
        />
      ) : (
        <IcebreakerAnswerCard className='max-w-[30rem]'>
          <IcebreakerSpeaker
            key={roundId}
            isViewerSpeaking={isViewerSpeaking}
            shortAnswer={speakerTurn.responseText}
            preferredName={speakerTurn.preferredName}
          />
        </IcebreakerAnswerCard>
      )}
    </div>
  )
}

export default IcebreakerFloor
