import {generateText} from '@tiptap/react'
import graphql from 'babel-plugin-relay/macro'
import {useState} from 'react'
import {useFragment} from 'react-relay'
import type {
  Icebreaker_meeting$data,
  Icebreaker_meeting$key
} from '../../../../__generated__/Icebreaker_meeting.graphql'
import useAtmosphere from '../../../../hooks/useAtmosphere'
import useBreakpoint from '../../../../hooks/useBreakpoint'
import {serverTipTapExtensions} from '../../../../shared/tiptap/serverTipTapExtensions'
import {Threshold} from '../../../../types/constEnums'
import {Button} from '../../../../ui/Button/Button'
import type {CheckInCardKind} from './checkInCardKinds'
import getCheckInAnswerStatus from './getCheckInAnswerStatus'
import type {IcebreakerAIAccess} from './IcebreakerAIAccess'
import IcebreakerAnswerBar from './IcebreakerAnswerBar'
import IcebreakerAnswerPanel from './IcebreakerAnswerPanel'
import IcebreakerFloor from './IcebreakerFloor'
import IcebreakerReadyBody from './IcebreakerReadyBody'
import IcebreakerReadyFooter from './IcebreakerReadyFooter'
import toCheckInTurns from './toCheckInTurns'

// a picture is found by searching Klipy, so a server without it offers no Picture swap
const getSwapKinds = (): CheckInCardKind[] =>
  window.__ACTION__?.GIF_PROVIDER === 'klipy'
    ? ['picture', 'spectrum', 'question']
    : ['spectrum', 'question']

interface Props {
  meetingRef: Icebreaker_meeting$key
}

// AI writes questions only where the server has a key and the organization allows it
const getAIAccess = (team: Icebreaker_meeting$data['team']): IcebreakerAIAccess | null => {
  const {orgId, qualAIMeetingsCount, organization} = team
  if (!window.__ACTION__?.hasOpenAI || !organization.useAI) return null
  const starterAIMeetingsLeft =
    organization.tier === 'starter'
      ? Math.max(0, Threshold.MAX_QUAL_AI_MEETINGS - qualAIMeetingsCount)
      : null
  return {orgId, starterAIMeetingsLeft}
}

const Icebreaker = ({meetingRef}: Props) => {
  const meeting = useFragment(
    graphql`
      fragment Icebreaker_meeting on NewMeeting {
        id
        facilitatorUserId
        facilitatorStageId
        team {
          orgId
          qualAIMeetingsCount
          organization {
            tier
            useAI
          }
        }
        localStage {
          id
        }
        phases {
          phaseType
          ... on CheckInPhase {
            checkInQuestion
            clearedTurnCount
            checkInCard {
              id
              kind
              spectrumPicture
              spectrumEnds {
                label
                description
              }
            }
            checkInGreeting {
              ...NewMeetingCheckInGreeting_checkInGreeting
            }
            stages {
              id
              isComplete
              hasResponse
              ...IcebreakerReactions_stage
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
  const isWide = useBreakpoint(640)
  const [panelChoice, setPanelChoice] = useState<boolean | null>(null)
  const {id: meetingId, facilitatorUserId, facilitatorStageId, localStage, phases, team} = meeting
  const checkInPhase = phases.find(({phaseType}) => phaseType === 'checkin')
  const stages = checkInPhase?.stages
  const speakerIdx = stages?.findIndex(({id}) => id === localStage.id) ?? -1
  const speakerStage = stages?.[speakerIdx]
  const {checkInQuestion, checkInGreeting, clearedTurnCount, checkInCard} = checkInPhase ?? {}
  if (!stages || !speakerStage || !checkInGreeting || checkInQuestion === undefined) return null
  const turns = toCheckInTurns(stages)
  const kind = checkInCard?.kind ?? 'question'
  const viewerIdx = turns.findIndex(({userId}) => userId === viewerId)
  const viewerTurn = turns[viewerIdx]
  const canGetReady = !!viewerTurn && speakerIdx !== viewerIdx
  // pictures and spectrums take a moment to get ready, so a wide screen shows the panel at once
  const isPanelOpen = panelChoice ?? (isWide && kind !== 'question')
  const answerStatus = getCheckInAnswerStatus(turns, viewerIdx, speakerIdx)
  const questionText = generateText(JSON.parse(checkInQuestion), serverTipTapExtensions)
  const isViewerReady = !!viewerTurn?.hasResponse
  const barLabel =
    kind === 'question'
      ? 'Nothing to get ready'
      : isViewerReady
        ? 'Your answer is ready'
        : 'Get your answer ready'
  return (
    <div className='flex min-h-0 w-full flex-1'>
      <div className='relative flex min-h-0 flex-1 flex-col overflow-y-auto'>
        {canGetReady && !isPanelOpen && (
          <Button
            variant='outline'
            size='sm'
            onClick={() => setPanelChoice(true)}
            className='absolute top-3 right-4 hidden sm:inline-flex'
          >
            Your answer
          </Button>
        )}
        <IcebreakerFloor
          meetingId={meetingId}
          kind={kind}
          swapKinds={getSwapKinds()}
          aiAccess={getAIAccess(team)}
          checkInQuestion={checkInQuestion}
          spectrumPicture={checkInCard?.spectrumPicture ?? null}
          spectrumEnds={checkInCard?.spectrumEnds ?? null}
          isFacilitating={facilitatorUserId === viewerId}
          facilitatorUserId={facilitatorUserId}
          turns={turns}
          speakerIdx={speakerIdx}
          viewerId={viewerId}
          isRoundRestarted={!!clearedTurnCount && turns.every(({isComplete}) => !isComplete)}
          checkInGreetingRef={checkInGreeting}
          speakerUserRef={speakerStage.teamMember.user}
          speakerStageRef={
            speakerStage.isComplete || speakerStage.id === facilitatorStageId ? speakerStage : null
          }
        />
        {canGetReady && !isPanelOpen && (
          <IcebreakerAnswerBar
            label={barLabel}
            answerStatus={answerStatus}
            onOpen={() => setPanelChoice(true)}
          />
        )}
      </div>
      {canGetReady && isPanelOpen && (
        <IcebreakerAnswerPanel
          kind={kind}
          questionText={questionText}
          answerStatus={answerStatus}
          footer={<IcebreakerReadyFooter kind={kind} hasResponse={isViewerReady} />}
          onClose={() => setPanelChoice(false)}
        >
          <IcebreakerReadyBody
            meetingId={meetingId}
            kind={kind}
            questionText={questionText}
            spectrumPicture={checkInCard?.spectrumPicture ?? null}
            spectrumEnds={checkInCard?.spectrumEnds ?? null}
            viewerTurn={viewerTurn}
            savedNotes={stages[viewerIdx]?.response?.notes ?? ''}
          />
        </IcebreakerAnswerPanel>
      )}
    </div>
  )
}

export default Icebreaker
