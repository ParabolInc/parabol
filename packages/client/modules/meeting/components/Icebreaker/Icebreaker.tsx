import graphql from 'babel-plugin-relay/macro'
import {useEffect} from 'react'
import {useFragment} from 'react-relay'
import type {Icebreaker_meeting$key} from '../../../../__generated__/Icebreaker_meeting.graphql'
import useAtmosphere from '../../../../hooks/useAtmosphere'
import useBreakpoint from '../../../../hooks/useBreakpoint'
import useRightDrawer from '../../../../hooks/useRightDrawer'
import {Breakpoint} from '../../../../types/constEnums'
import IcebreakerFloatingReactions from './IcebreakerFloatingReactions'
import IcebreakerFloor from './IcebreakerFloor'
import IcebreakerReactionRow from './IcebreakerReactionRow'
import type {IcebreakerCardKind} from './icebreakerCardKinds'
import toIcebreakerTurns from './toIcebreakerTurns'

// a picture is found by searching Klipy, so a server without it offers no Picture swap
const getSwapKinds = (): IcebreakerCardKind[] =>
  window.__ACTION__?.GIF_PROVIDER === 'klipy'
    ? ['picture', 'spectrum', 'question']
    : ['spectrum', 'question']

interface Props {
  meetingRef: Icebreaker_meeting$key
}

const Icebreaker = ({meetingRef}: Props) => {
  const meeting = useFragment(
    graphql`
      fragment Icebreaker_meeting on NewMeeting {
        id
        endedAt
        facilitatorUserId
        facilitatorStageId
        localStage {
          id
        }
        phases {
          phaseType
          ... on CheckInPhase {
            ...IcebreakerPhaseFrag @relay(mask: false)
            checkInGreeting {
              ...NewMeetingCheckInGreeting_checkInGreeting
            }
            stages {
              teamMember {
                user {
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
  const {
    id: meetingId,
    endedAt,
    facilitatorUserId,
    facilitatorStageId,
    localStage,
    phases
  } = meeting
  const [, setDrawerTab] = useRightDrawer(meetingId, 'answer', false)
  const openAnswer = () => setDrawerTab('answer')
  const checkInPhase = phases.find(({phaseType}) => phaseType === 'checkin')
  const stages = checkInPhase?.stages
  const speakerIdx = stages?.findIndex(({id}) => id === localStage.id) ?? -1
  const speakerStage = stages?.[speakerIdx]
  const {checkInQuestion, checkInGreeting, wasRestarted, icebreakerKind, roundId, spectrum} =
    checkInPhase ?? {}
  const kind = icebreakerKind ?? 'question'
  const viewerResponse = stages?.find(({teamMember}) => teamMember.user.id === viewerId)?.response
  const hasViewerTurn = !!stages?.some(({teamMember}) => teamMember.user.id === viewerId)
  // a picture is only picked in Your answer, so each new one opens it at any width;
  // a pin also moves on the stage, so only a wide screen opens it for a spectrum
  useEffect(() => {
    if (!hasViewerTurn) return
    const isPictureToPick = kind === 'picture' && !viewerResponse?.gifUrl
    const isPinToPlace =
      kind === 'spectrum' && isDesktop && viewerResponse?.spectrumPosition == null
    if (isPictureToPick || isPinToPlace) openAnswer()
  }, [roundId])
  if (!stages || !speakerStage || !checkInGreeting || checkInQuestion === undefined || !roundId)
    return null
  const turns = toIcebreakerTurns(stages)
  // reactions are for whoever has the floor right now, so only that turn shows them, and its speaker can't send any;
  // nobody can react to a picture or a pin before it's on the stage, while a spoken answer is there from the start
  const isLiveTurn = !endedAt && speakerStage.id === facilitatorStageId
  const speakerResponse = speakerStage.response
  const isAnswerOnStageByKind: Record<IcebreakerCardKind, boolean> = {
    question: true,
    picture: !!speakerResponse?.gifUrl,
    spectrum: speakerResponse?.spectrumPosition != null
  }
  const canReact =
    isLiveTurn &&
    isAnswerOnStageByKind[kind] &&
    hasViewerTurn &&
    speakerStage.teamMember.user.id !== viewerId
  return (
    <div className='relative flex min-h-0 w-full flex-1 flex-col'>
      <div className='flex min-h-0 w-full flex-1 flex-col overflow-y-auto'>
        <IcebreakerFloor
          meetingId={meetingId}
          roundId={roundId}
          kind={kind}
          swapKinds={getSwapKinds()}
          checkInQuestion={checkInQuestion}
          spectrum={spectrum}
          isFacilitating={facilitatorUserId === viewerId}
          facilitatorUserId={facilitatorUserId}
          turns={turns}
          speakerIdx={speakerIdx}
          viewerId={viewerId}
          isRoundRestarted={!!wasRestarted && turns.every(({isComplete}) => !isComplete)}
          isLiveTurn={isLiveTurn}
          checkInGreetingRef={checkInGreeting}
          speakerUserRef={speakerStage.teamMember.user}
          onOpenAnswer={openAnswer}
        />
      </div>
      {isLiveTurn && <IcebreakerFloatingReactions />}
      {canReact && <IcebreakerReactionRow meetingId={meetingId} />}
    </div>
  )
}

export default Icebreaker
