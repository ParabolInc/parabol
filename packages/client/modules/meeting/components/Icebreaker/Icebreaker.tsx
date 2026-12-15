import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {Icebreaker_meeting$key} from '../../../../__generated__/Icebreaker_meeting.graphql'
import useAtmosphere from '../../../../hooks/useAtmosphere'
import {SwapHoriz} from '../../../../ui/icons'
import type {CheckInTurn} from './CheckInTurn'
import IcebreakerQuestionCard from './IcebreakerQuestionCard'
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
        facilitatorStageId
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
  const {id: meetingId, facilitatorUserId, facilitatorStageId, localStage, phases} = meeting
  const checkInPhase = phases.find(({phaseType}) => phaseType === 'checkin')
  const stages = checkInPhase?.stages
  const speakerIdx = stages?.findIndex(({id}) => id === localStage.id) ?? -1
  const speakerStage = stages?.[speakerIdx]
  const {checkInQuestion, checkInGreeting, clearedTurnCount} = checkInPhase ?? {}
  if (!stages || !speakerStage || !checkInGreeting || checkInQuestion === undefined) return null
  const turns: CheckInTurn[] = stages.map(({id, isComplete, teamMember: {user}}) => ({
    stageId: id,
    userId: user.id,
    preferredName: user.preferredName,
    picture: user.picture,
    isComplete
  }))
  const speaker = speakerStage.teamMember.user
  const isFacilitating = facilitatorUserId === viewerId
  const isRoundRestarted = !!clearedTurnCount && turns.every(({isComplete}) => !isComplete)
  const facilitatorName = turns.find(({userId}) => userId === facilitatorUserId)?.preferredName
  const nextTurn = turns[speakerIdx + 1]
  return (
    <div className='flex min-h-0 w-full flex-1 flex-col overflow-y-auto'>
      <div className='m-auto flex w-full max-w-[40rem] flex-col items-center gap-6 px-4 py-6'>
        <IcebreakerQuestionCard
          meetingId={meetingId}
          checkInQuestion={checkInQuestion}
          isFacilitating={isFacilitating}
          facilitatorStageId={facilitatorStageId}
          turns={turns}
          viewerId={viewerId}
        />
        {isRoundRestarted && !isFacilitating && (
          <p className='-mt-3 m-0 flex w-full items-center gap-2 rounded-md border border-callout-info-edge bg-callout-info-fill px-3 py-2 text-fg-primary text-sm'>
            <SwapHoriz className='shrink-0 text-callout-info-icon text-lg' />
            {`${facilitatorName ?? 'The facilitator'} changed the question for everyone, so the answers so far were cleared.`}
          </p>
        )}
        <IcebreakerSpeaker
          isViewerSpeaking={speaker.id === viewerId}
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
    </div>
  )
}

export default Icebreaker
