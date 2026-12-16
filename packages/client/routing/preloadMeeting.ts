import graphql from 'babel-plugin-relay/macro'
import {createOperationDescriptor, getRequest} from 'relay-runtime'
import type {preloadMeetingQuery} from '../__generated__/preloadMeetingQuery.graphql'
import type Atmosphere from '../Atmosphere'
import meetingLookup from '../components/meetingLookup'
import findEntryPhase from '../utils/meetings/findEntryPhase'

const query = graphql`
  query preloadMeetingQuery($meetingId: ID!) {
    viewer {
      meeting(meetingId: $meetingId) {
        meetingType
        facilitatorStageId
        phases {
          phaseType
          stages {
            id
          }
        }
      }
    }
  }
`

// A lazy component whose code hasn't loaded when it first renders suspends, and React then holds its fallback for
// up to 300ms, so the meeting's code and its opening phase's code load before the meeting renders. A failed load is
// left to the render, which loads it again and reports the failure
const preloadMeeting = async (atmosphere: Atmosphere, meetingId: string, pathname: string) => {
  const operation = createOperationDescriptor(getRequest(query), {meetingId})
  const snapshot = atmosphere.lookup(operation.fragment)
  if (snapshot.isMissingData) return
  const meeting = (snapshot.data as preloadMeetingQuery['response']).viewer.meeting
  if (!meeting) return
  const {meetingType, facilitatorStageId, phases} = meeting
  try {
    const meetingModule = await meetingLookup[meetingType].preload()
    const phaseType = findEntryPhase(phases, facilitatorStageId, pathname)?.phaseType
    if (!phaseType || !('phaseLookup' in meetingModule)) return
    await meetingModule.phaseLookup[phaseType]?.preload()
  } catch {}
}

export default preloadMeeting
