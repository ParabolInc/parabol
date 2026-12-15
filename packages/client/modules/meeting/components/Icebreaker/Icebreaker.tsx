import graphql from 'babel-plugin-relay/macro'
import {useEffect} from 'react'
import {useFragment} from 'react-relay'
import type {
  Icebreaker_meeting$data,
  Icebreaker_meeting$key
} from '../../../../__generated__/Icebreaker_meeting.graphql'
import useAtmosphere from '../../../../hooks/useAtmosphere'
import useBreakpoint from '../../../../hooks/useBreakpoint'
import useRightDrawer from '../../../../hooks/useRightDrawer'
import {Breakpoint, Threshold} from '../../../../types/constEnums'
import type {CheckInCardKind} from './checkInCardKinds'
import type {IcebreakerAIAccess} from './IcebreakerAIAccess'
import IcebreakerFloor from './IcebreakerFloor'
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
  const isDesktop = useBreakpoint(Breakpoint.SIDEBAR_LEFT)
  const {id: meetingId, facilitatorUserId, facilitatorStageId, localStage, phases, team} = meeting
  const [, setDrawerTab] = useRightDrawer(meetingId, 'answer', false)
  const openAnswer = () => setDrawerTab('answer')
  const checkInPhase = phases.find(({phaseType}) => phaseType === 'checkin')
  const stages = checkInPhase?.stages
  const speakerIdx = stages?.findIndex(({id}) => id === localStage.id) ?? -1
  const speakerStage = stages?.[speakerIdx]
  const {checkInQuestion, checkInGreeting, clearedTurnCount, checkInCard} = checkInPhase ?? {}
  const kind = checkInCard?.kind ?? 'question'
  const hasViewerTurn = !!stages?.some(({teamMember}) => teamMember.user.id === viewerId)
  // pictures and spectrums take a moment to get ready, so a wide screen opens Your answer for each new one
  useEffect(() => {
    if (isDesktop && hasViewerTurn && kind !== 'question') openAnswer()
  }, [checkInQuestion])
  if (!stages || !speakerStage || !checkInGreeting || checkInQuestion === undefined) return null
  const turns = toCheckInTurns(stages)
  return (
    <div className='flex min-h-0 w-full flex-1 flex-col overflow-y-auto'>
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
        onOpenAnswer={openAnswer}
      />
    </div>
  )
}

export default Icebreaker
