import {generateText} from '@tiptap/react'
import graphql from 'babel-plugin-relay/macro'
import {useState} from 'react'
import {useFragment} from 'react-relay'
import type {Icebreaker_meeting$key} from '../../../../__generated__/Icebreaker_meeting.graphql'
import useAtmosphere from '../../../../hooks/useAtmosphere'
import {serverTipTapExtensions} from '../../../../shared/tiptap/serverTipTapExtensions'
import {Button} from '../../../../ui/Button/Button'
import type {CheckInTurn} from './CheckInTurn'
import getCheckInAnswerStatus from './getCheckInAnswerStatus'
import IcebreakerAnswerBar from './IcebreakerAnswerBar'
import IcebreakerAnswerPanel from './IcebreakerAnswerPanel'
import IcebreakerQuestionCard from './IcebreakerQuestionCard'
import IcebreakerRestartNotice from './IcebreakerRestartNotice'
import IcebreakerSpeaker from './IcebreakerSpeaker'
import IcebreakerTurns from './IcebreakerTurns'

interface Props {
  meetingRef: Icebreaker_meeting$key
}

const Icebreaker = ({meetingRef}: Props) => {
  const meeting = useFragment(
    graphql`
      fragment Icebreaker_meeting on NewMeeting {
        id
        facilitatorUserId
        localStage {
          id
        }
        phases {
          phaseType
          ... on CheckInPhase {
            checkInQuestion
            clearedTurnCount
            checkInGreeting {
              ...NewMeetingCheckInGreeting_checkInGreeting
            }
            stages {
              id
              isComplete
              hasResponse
              response {
                ...useUpdateCheckInResponseMutation_response @relay(mask: false)
              }
              teamMember {
                user {
                  id
                  preferredName
                  picture
                  ...NewMeetingCheckInGreeting_user
                }
              }
            }
          }
        }
      }
    `,
    meetingRef
  )
  const {viewerId} = useAtmosphere()
  const [isAnswerPanelOpen, setIsAnswerPanelOpen] = useState(false)
  const {id: meetingId, facilitatorUserId, localStage, phases} = meeting
  const checkInPhase = phases.find(({phaseType}) => phaseType === 'checkin')
  const stages = checkInPhase?.stages
  const speakerIdx = stages?.findIndex(({id}) => id === localStage.id) ?? -1
  const speakerStage = stages?.[speakerIdx]
  const {checkInQuestion, checkInGreeting, clearedTurnCount} = checkInPhase ?? {}
  if (!stages || !speakerStage || !checkInGreeting || checkInQuestion === undefined) return null
  const turns: CheckInTurn[] = stages.map((stage) => ({
    stageId: stage.id,
    userId: stage.teamMember.user.id,
    preferredName: stage.teamMember.user.preferredName,
    picture: stage.teamMember.user.picture,
    isComplete: stage.isComplete,
    hasResponse: stage.hasResponse,
    responseText: stage.response?.text ?? null
  }))
  const speaker = speakerStage.teamMember.user
  const isFacilitating = facilitatorUserId === viewerId
  const isRoundRestarted = !!clearedTurnCount && turns.every(({isComplete}) => !isComplete)
  const facilitatorName = turns.find(({userId}) => userId === facilitatorUserId)?.preferredName
  const nextTurn = turns[speakerIdx + 1]
  const viewerIdx = turns.findIndex(({userId}) => userId === viewerId)
  const canGetReady = viewerIdx !== -1 && speaker.id !== viewerId
  const answerStatus = getCheckInAnswerStatus(turns, viewerIdx, speakerIdx)
  const questionText = generateText(JSON.parse(checkInQuestion), serverTipTapExtensions)
  return (
    <div className='flex min-h-0 w-full flex-1'>
      <div className='relative flex min-h-0 flex-1 flex-col overflow-y-auto'>
        {canGetReady && !isAnswerPanelOpen && (
          <Button
            variant='outline'
            size='sm'
            onClick={() => setIsAnswerPanelOpen(true)}
            className='absolute top-3 right-4 hidden sm:inline-flex'
          >
            Your answer
          </Button>
        )}
        <div className='m-auto flex w-full max-w-[40rem] flex-col items-center gap-6 px-4 py-6'>
          <IcebreakerQuestionCard
            meetingId={meetingId}
            checkInQuestion={checkInQuestion}
            isFacilitating={isFacilitating}
            turns={turns}
            viewerId={viewerId}
          />
          {isRoundRestarted && !isFacilitating && (
            <IcebreakerRestartNotice facilitatorName={facilitatorName ?? 'The facilitator'} />
          )}
          <IcebreakerSpeaker
            key={checkInQuestion}
            meetingId={meetingId}
            isViewerSpeaking={speaker.id === viewerId}
            lineText={speakerStage.response?.text ?? null}
            picture={speaker.picture}
            preferredName={speaker.preferredName}
            checkInGreetingRef={checkInGreeting}
            userRef={speaker}
          />
          <IcebreakerTurns
            turns={turns}
            speakerStageId={speakerStage.id}
            viewerId={viewerId}
            isRoundRestarted={isRoundRestarted}
          />
          {nextTurn && (
            <p className='m-0 text-fg-secondary text-sm sm:hidden'>
              {`Up next: ${nextTurn.userId === viewerId ? 'you' : nextTurn.preferredName}`}
            </p>
          )}
        </div>
        {canGetReady && !isAnswerPanelOpen && (
          <IcebreakerAnswerBar
            answerStatus={answerStatus}
            onOpen={() => setIsAnswerPanelOpen(true)}
          />
        )}
      </div>
      {canGetReady && isAnswerPanelOpen && (
        <IcebreakerAnswerPanel
          meetingId={meetingId}
          questionText={questionText}
          answerStatus={answerStatus}
          savedNotes={stages[viewerIdx]?.response?.notes ?? ''}
          onClose={() => setIsAnswerPanelOpen(false)}
        />
      )}
    </div>
  )
}

export default Icebreaker
