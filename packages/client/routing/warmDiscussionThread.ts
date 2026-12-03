import graphql from 'babel-plugin-relay/macro'
import {createOperationDescriptor, getRequest} from 'relay-runtime'
import discussionThreadQuery, {
  type DiscussionThreadQuery
} from '../__generated__/DiscussionThreadQuery.graphql'
import type {warmDiscussionThreadQuery} from '../__generated__/warmDiscussionThreadQuery.graphql'
import type Atmosphere from '../Atmosphere'
import getMeetingPathParams from '../utils/meetings/getMeetingPathParams'
import type {QueryRefs} from './queryRefs'

// Concrete stage types, not DiscussionThreadStage: the meeting query never stores which stages implement that
// interface, so reading through it would always count as missing data
const query = graphql`
  query warmDiscussionThreadQuery($meetingId: ID!) {
    viewer {
      meeting(meetingId: $meetingId) {
        facilitatorStageId
        phases {
          phaseType
          stages {
            id
            ... on AgendaItemsStage {
              discussionId
            }
            ... on RetroDiscussStage {
              discussionId
            }
            ... on EstimateStage {
              discussionId
            }
          }
        }
      }
    }
  }
`

// Phases that show their stage's thread as soon as they open; a standup's drawer waits for the viewer to pick a response
const threadPhaseTypes: ReadonlyArray<string> = ['agendaitems', 'discuss', 'ESTIMATE']

// Starts loading the thread of the stage the URL names, or the facilitator's stage, once the meeting is in the store,
// so it loads while the meeting renders instead of after
const warmDiscussionThread = (
  atmosphere: Atmosphere,
  queryRefs: QueryRefs,
  meetingId: string,
  pathname: string
) => {
  const operation = createOperationDescriptor(getRequest(query), {meetingId})
  const snapshot = atmosphere.lookup(operation.fragment)
  if (snapshot.isMissingData) return
  const meeting = (snapshot.data as warmDiscussionThreadQuery['response']).viewer.meeting
  if (!meeting) return
  const {phaseType, stageIdx} = getMeetingPathParams(pathname)
  const phase = phaseType
    ? meeting.phases.find((candidate) => candidate.phaseType === phaseType)
    : meeting.phases.find(({stages}) => stages.some(({id}) => id === meeting.facilitatorStageId))
  if (!phase || !threadPhaseTypes.includes(phase.phaseType)) return
  const stage = phaseType
    ? phase.stages[stageIdx ?? 0]
    : phase.stages.find(({id}) => id === meeting.facilitatorStageId)
  if (!stage?.discussionId) return
  queryRefs.start<DiscussionThreadQuery>(discussionThreadQuery, {discussionId: stage.discussionId})
}

export default warmDiscussionThread
