import {generateText} from '@tiptap/react'
import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {IcebreakerAnswerTab_meeting$key} from '../../../../__generated__/IcebreakerAnswerTab_meeting.graphql'
import useAtmosphere from '../../../../hooks/useAtmosphere'
import useRightDrawer from '../../../../hooks/useRightDrawer'
import {serverTipTapExtensions} from '../../../../shared/tiptap/serverTipTapExtensions'
import IcebreakerReadyBody from './IcebreakerReadyBody'
import toIcebreakerTurns from './toIcebreakerTurns'

interface Props {
  meetingRef: IcebreakerAnswerTab_meeting$key
}

const IcebreakerAnswerTab = ({meetingRef}: Props) => {
  const meeting = useFragment(
    graphql`
      fragment IcebreakerAnswerTab_meeting on NewMeeting {
        id
        facilitatorStageId
        phases {
          phaseType
          ... on CheckInPhase {
            checkInQuestion
            icebreakerKind
            icebreakerRoundId
            icebreakerCard {
              spectrumPicture
              spectrumEnds {
                label
                description
              }
            }
            stages {
              id
              isComplete
              hasResponse
              response {
                ...useUpdateIcebreakerResponseMutation_response @relay(mask: false)
              }
              teamMember {
                user {
                  id
                  preferredName
                  picture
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
  const [, , closeDrawer] = useRightDrawer(meeting.id, 'answer', false)
  const checkInPhase = meeting.phases.find(({phaseType}) => phaseType === 'checkin')
  const {checkInQuestion, icebreakerKind, icebreakerRoundId, icebreakerCard, stages} =
    checkInPhase ?? {}
  if (!stages || checkInQuestion === undefined || !icebreakerRoundId) return null
  const turns = toIcebreakerTurns(stages)
  const viewerIdx = turns.findIndex(({userId}) => userId === viewerId)
  const viewerTurn = turns[viewerIdx]
  const questionText = generateText(JSON.parse(checkInQuestion), serverTipTapExtensions)
  return (
    <div className='flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4'>
      <p className='m-0 font-semibold text-base text-fg-primary'>{questionText}</p>
      {viewerTurn ? (
        <IcebreakerReadyBody
          meetingId={meeting.id}
          roundId={icebreakerRoundId}
          kind={icebreakerKind ?? 'question'}
          questionText={questionText}
          spectrumPicture={icebreakerCard?.spectrumPicture ?? null}
          spectrumEnds={icebreakerCard?.spectrumEnds ?? null}
          viewerTurn={viewerTurn}
          isTurnStarted={viewerTurn.isComplete || viewerTurn.stageId === meeting.facilitatorStageId}
          onSent={closeDrawer}
        />
      ) : (
        <p className='m-0 text-fg-secondary text-sm'>Join the meeting to get a turn.</p>
      )}
    </div>
  )
}

export default IcebreakerAnswerTab
