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
import type {IcebreakerCardKind} from './icebreakerCardKinds'
import {type SpectrumEndWords, toSpectrumEnds} from './SpectrumEndWords'
import type {SpectrumPicture} from './spectrumScenes'

interface Props {
  meetingId: string
  roundId: string
  kind: IcebreakerCardKind
  swapKinds: IcebreakerCardKind[]
  canWriteWithAI: boolean
  checkInQuestion: string
  spectrumPicture: SpectrumPicture | null
  spectrumEnds: readonly SpectrumEndWords[] | null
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
  const {
    meetingId,
    kind,
    swapKinds,
    canWriteWithAI,
    checkInQuestion,
    spectrumPicture,
    spectrumEnds,
    roundId
  } = props
  const {isFacilitating, facilitatorUserId, turns, speakerIdx, viewerId, isRoundRestarted} = props
  const {isLiveTurn} = props
  const {checkInGreetingRef, speakerUserRef, onOpenAnswer} = props
  const speakerTurn = turns[speakerIdx]
  const ends = toSpectrumEnds(spectrumEnds)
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
        canWriteWithAI={canWriteWithAI}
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
          key={checkInQuestion}
          speakerTurn={speakerTurn}
          viewerId={viewerId}
          onOpenAnswer={onOpenAnswer}
        />
      ) : kind === 'spectrum' && spectrumPicture && ends ? (
        <IcebreakerSpectrumStage
          key={checkInQuestion}
          meetingId={meetingId}
          roundId={roundId}
          picture={spectrumPicture}
          ends={ends}
          speakerTurn={speakerTurn}
          turns={turns}
          viewerId={viewerId}
        />
      ) : (
        <IcebreakerAnswerCard className='max-w-[30rem]'>
          <IcebreakerSpeaker
            key={checkInQuestion}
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
