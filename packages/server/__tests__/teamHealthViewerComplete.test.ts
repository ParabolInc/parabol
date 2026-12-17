import {addTeammate, sendPublic, signUp, subscribeToNotifications} from './common'

const START = `
  mutation StartTeamHealth($teamIds: [ID!]!, $templateId: ID!) {
    startTeamHealth(teamIds: $teamIds, templateId: $templateId) {
      meetings {
        id
        phases {
          phaseType
          stages { id }
        }
      }
    }
  }
`

const RESPOND = `
  mutation SetTeamHealthResponse($meetingId: ID!, $stageId: ID!, $score: PositiveInt) {
    setTeamHealthResponse(
      meetingId: $meetingId
      stageId: $stageId
      score: $score
      isAnonymous: true
    ) {
      meeting {
        id
        isViewerComplete
      }
    }
  }
`

const SPECTATE = `
  mutation SetTeamHealthSpectate($meetingId: ID!, $isSpectating: Boolean!) {
    setTeamHealthSpectate(meetingId: $meetingId, isSpectating: $isSpectating) {
      meetingMember { id }
    }
  }
`

const IS_COMPLETE = `
  query ViewerComplete($meetingId: ID!) {
    viewer {
      meeting(meetingId: $meetingId) {
        ... on TeamHealthMeeting {
          isViewerComplete
        }
      }
    }
  }
`

const readIsComplete = async (meetingId: string, cookie: string) => {
  const res = await sendPublic({query: IS_COMPLETE, variables: {meetingId}, cookie})
  return res.data.viewer.meeting.isViewerComplete
}

test('isViewerComplete flips only once every question has an answer', async () => {
  const {teamId, cookie} = await signUp()
  const start = await sendPublic({
    query: START,
    variables: {teamIds: [teamId], templateId: 'googleProjectAristotleTemplate'},
    cookie
  })
  const meeting = start.data.startTeamHealth.meetings[0]
  const meetingId = meeting.id
  const responseStages = meeting.phases.find(
    (phase: any) => phase.phaseType === 'TEAM_HEALTH_RESPONSE'
  ).stages
  expect(responseStages.length).toBeGreaterThan(1)

  expect(await readIsComplete(meetingId, cookie)).toBe(false)

  await sendPublic({query: SPECTATE, variables: {meetingId, isSpectating: false}, cookie})
  for (const [idx, stage] of responseStages.entries()) {
    // a skipped question is a deliberate answer, so the last one goes in with a null score
    const score = idx === responseStages.length - 1 ? null : 3
    const res = await sendPublic({
      query: RESPOND,
      variables: {meetingId, stageId: stage.id, score},
      cookie
    })
    const isLast = idx === responseStages.length - 1
    expect(res.data.setTeamHealthResponse.meeting.isViewerComplete).toBe(isLast)
    expect(await readIsComplete(meetingId, cookie)).toBe(isLast)
  }
})

const TEAM_HEALTH_COUNTS = `
  subscription TeamHealthCounts {
    teamSubscription {
      fieldName
      SetTeamHealthResponsePayload {
        meeting { id respondentCount isViewerComplete }
      }
    }
  }
`
const healthMeetingOf = (message: {payload?: any}) =>
  message.payload?.data?.teamSubscription?.SetTeamHealthResponsePayload?.meeting

test('the team hears a person’s first answer and the one that completes them, and nothing between', async () => {
  const owner = await signUp()
  const teammate = await addTeammate(owner.teamId)
  const start = await sendPublic({
    query: START,
    variables: {teamIds: [owner.teamId], templateId: 'googleProjectAristotleTemplate'},
    cookie: owner.cookie
  })
  const meeting = start.data.startTeamHealth.meetings[0]
  const responseStages = meeting.phases.find(
    (phase: any) => phase.phaseType === 'TEAM_HEALTH_RESPONSE'
  ).stages
  expect(responseStages.length).toBeGreaterThan(2)
  const ownerToken = owner.cookie.split('__Host-Http-authToken=')[1]!.split(';')[0]!
  const ownerStream = await subscribeToNotifications(ownerToken, TEAM_HEALTH_COUNTS)
  const teammateStream = await subscribeToNotifications(teammate.bearerToken, TEAM_HEALTH_COUNTS)
  const answer = (stageId: string, score: number) =>
    sendPublic({
      query: RESPOND,
      variables: {meetingId: meeting.id, stageId, score},
      cookie: owner.cookie
    })

  await sendPublic({
    query: SPECTATE,
    variables: {meetingId: meeting.id, isSpectating: false},
    cookie: owner.cookie
  })
  await answer(responseStages[0].id, 3)
  await answer(responseStages[0].id, 5)
  for (const stage of responseStages.slice(1, -1)) {
    await answer(stage.id, 3)
  }
  await answer(responseStages.at(-1).id, 3)
  const ownerFinished = await ownerStream.waitFor(
    (message) => healthMeetingOf(message)?.isViewerComplete === true
  )
  const teammateHeard = await teammateStream.waitFor((message) => !!healthMeetingOf(message))
  ownerStream.socket.close()
  teammateStream.socket.close()
  expect(healthMeetingOf(ownerFinished)).toEqual({
    id: meeting.id,
    respondentCount: 1,
    isViewerComplete: true
  })
  expect(healthMeetingOf(teammateHeard)).toEqual({
    id: meeting.id,
    respondentCount: 1,
    isViewerComplete: false
  })
  const ownerHealthMeetings = ownerStream.messages.map(healthMeetingOf).filter(Boolean)
  expect(ownerHealthMeetings).toEqual([
    {id: meeting.id, respondentCount: 1, isViewerComplete: false},
    {id: meeting.id, respondentCount: 1, isViewerComplete: true}
  ])
})
