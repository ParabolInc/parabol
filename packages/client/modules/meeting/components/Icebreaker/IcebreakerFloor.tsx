import type {IcebreakerReactions_stage$key} from '../../../../__generated__/IcebreakerReactions_stage.graphql'
import type {NewMeetingCheckInGreeting_checkInGreeting$key} from '../../../../__generated__/NewMeetingCheckInGreeting_checkInGreeting.graphql'
import type {NewMeetingCheckInGreeting_user$key} from '../../../../__generated__/NewMeetingCheckInGreeting_user.graphql'
import NewMeetingCheckInGreeting from '../NewMeetingCheckInGreeting'
import type {CheckInTurn} from './CheckInTurn'
import type {CheckInCardKind} from './checkInCardKinds'
import type {IcebreakerAIAccess} from './IcebreakerAIAccess'
import IcebreakerPictureStage from './IcebreakerPictureStage'
import IcebreakerQuestionCard from './IcebreakerQuestionCard'
import IcebreakerReactions from './IcebreakerReactions'
import IcebreakerRestartNotice from './IcebreakerRestartNotice'
import IcebreakerSpeaker from './IcebreakerSpeaker'
import IcebreakerSpeakerHeader from './IcebreakerSpeakerHeader'
import IcebreakerSpectrumStage from './IcebreakerSpectrumStage'
import IcebreakerTurns from './IcebreakerTurns'
import {type SpectrumEndWords, toSpectrumEnds} from './SpectrumEndWords'
import type {SpectrumPicture} from './spectrumScenes'

interface Props {
  meetingId: string
  kind: CheckInCardKind
  swapKinds: CheckInCardKind[]
  aiAccess: IcebreakerAIAccess | null
  checkInQuestion: string
  spectrumPicture: SpectrumPicture | null
  spectrumEnds: readonly SpectrumEndWords[] | null
  isFacilitating: boolean
  facilitatorUserId: string
  turns: CheckInTurn[]
  speakerIdx: number
  viewerId: string
  isRoundRestarted: boolean
  checkInGreetingRef: NewMeetingCheckInGreeting_checkInGreeting$key
  speakerUserRef: NewMeetingCheckInGreeting_user$key
  /** null until the speaker's turn has started, since nobody can react to it before then */
  speakerStageRef: IcebreakerReactions_stage$key | null
}

const IcebreakerFloor = (props: Props) => {
  const {meetingId, kind, swapKinds, aiAccess, checkInQuestion, spectrumPicture, spectrumEnds} =
    props
  const {isFacilitating, facilitatorUserId, turns, speakerIdx, viewerId, isRoundRestarted} = props
  const {checkInGreetingRef, speakerUserRef, speakerStageRef} = props
  const speakerTurn = turns[speakerIdx]
  const ends = toSpectrumEnds(spectrumEnds)
  if (!speakerTurn) return null
  const isViewerSpeaking = speakerTurn.userId === viewerId
  const facilitatorName = turns.find(({userId}) => userId === facilitatorUserId)?.preferredName
  const nextTurn = turns[speakerIdx + 1]
  const greeting = (
    <NewMeetingCheckInGreeting
      checkInGreetingRef={checkInGreetingRef}
      userRef={speakerUserRef}
      className='text-xl'
    />
  )
  return (
    <div className='m-auto flex w-full max-w-[44rem] flex-col items-center gap-6 px-4 pt-6 pb-28'>
      <IcebreakerQuestionCard
        meetingId={meetingId}
        kind={kind}
        swapKinds={swapKinds}
        aiAccess={aiAccess}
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
          meetingId={meetingId}
          speakerTurn={speakerTurn}
          viewerId={viewerId}
          header={
            <IcebreakerSpeakerHeader
              picture={speakerTurn.picture}
              preferredName={speakerTurn.preferredName}
              greeting={greeting}
              isViewerSpeaking={isViewerSpeaking}
            />
          }
        />
      ) : kind === 'spectrum' && spectrumPicture && ends ? (
        <IcebreakerSpectrumStage
          key={checkInQuestion}
          meetingId={meetingId}
          picture={spectrumPicture}
          ends={ends}
          speakerTurn={speakerTurn}
          turns={turns}
          viewerId={viewerId}
          header={
            <IcebreakerSpeakerHeader
              picture={speakerTurn.picture}
              preferredName={speakerTurn.preferredName}
              greeting={greeting}
              isViewerSpeaking={isViewerSpeaking}
            />
          }
        />
      ) : (
        <IcebreakerSpeaker
          key={checkInQuestion}
          meetingId={meetingId}
          isViewerSpeaking={isViewerSpeaking}
          lineText={speakerTurn.responseText}
          picture={speakerTurn.picture}
          preferredName={speakerTurn.preferredName}
          checkInGreetingRef={checkInGreetingRef}
          userRef={speakerUserRef}
        />
      )}
      {speakerStageRef && <IcebreakerReactions meetingId={meetingId} stageRef={speakerStageRef} />}
      <IcebreakerTurns
        turns={turns}
        speakerStageId={speakerTurn.stageId}
        viewerId={viewerId}
        isRoundRestarted={isRoundRestarted}
      />
      {nextTurn && (
        <p className='m-0 text-fg-secondary text-sm sm:hidden'>
          {`Up next: ${nextTurn.userId === viewerId ? 'you' : nextTurn.preferredName}`}
        </p>
      )}
    </div>
  )
}

export default IcebreakerFloor
