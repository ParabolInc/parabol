import {getUserTeams, sendPublic, signUp} from './common'

type Viewer = {teamId: string; cookie: string}

const send = async (viewer: Viewer, query: string, variables: Record<string, unknown>) => {
  const res = await sendPublic({query, variables, cookie: viewer.cookie})
  expect(res.errors).toBeUndefined()
  return res.data
}

const signUpWithTeamHealthInRetros = async (): Promise<Viewer> => {
  const {userId, cookie} = await signUp()
  const {id: teamId} = (await getUserTeams(userId))[0]
  const viewer = {teamId, cookie}
  const settings = await send(
    viewer,
    `query RetroSettings($teamId: ID!) {
      viewer {
        team(teamId: $teamId) {
          meetingSettings(meetingType: retrospective) {
            id
          }
        }
      }
    }`,
    {teamId}
  )
  await send(
    viewer,
    `mutation EnableTeamHealth($settingsId: ID!) {
      setMeetingSettings(settingsId: $settingsId, teamHealthEnabled: true) {
        settings {
          id
        }
      }
    }`,
    {settingsId: settings.viewer.team.meetingSettings.id}
  )
  return viewer
}

const startRetro = async (viewer: Viewer) => {
  const data = await send(
    viewer,
    `mutation StartRetro($teamId: ID!) {
      startRetrospective(teamId: $teamId) {
        meeting {
          id
          phases {
            phaseType
            stages {
              id
            }
          }
        }
      }
    }`,
    {teamId: viewer.teamId}
  )
  const {id, phases} = data.startRetrospective.meeting
  const stageIdOf = (phaseType: string) =>
    phases.find((phase: {phaseType: string}) => phase.phaseType === phaseType).stages[0]
      .id as string
  return {
    retroId: id as string,
    teamHealthStageId: stageIdOf('TEAM_HEALTH'),
    reflectStageId: stageIdOf('reflect')
  }
}

const startCheck = async (viewer: Viewer) => {
  const data = await send(
    viewer,
    `mutation StartCheck($teamIds: [ID!]!) {
      startTeamHealth(teamIds: $teamIds, templateId: "everythingBagelTemplate") {
        meetings {
          id
        }
      }
    }`,
    {teamIds: [viewer.teamId]}
  )
  return data.startTeamHealth.meetings[0].id as string
}

const navigate = (
  viewer: Viewer,
  meetingId: string,
  stageIds: {facilitatorStageId?: string; completedStageId?: string}
) =>
  send(
    viewer,
    `mutation Navigate($meetingId: ID!, $facilitatorStageId: ID, $completedStageId: ID) {
      navigateMeeting(meetingId: $meetingId, facilitatorStageId: $facilitatorStageId, completedStageId: $completedStageId) {
        meetingId
      }
    }`,
    {meetingId, ...stageIds}
  )

const revealCheck = (viewer: Viewer, meetingId: string) =>
  send(
    viewer,
    `mutation RevealCheck($meetingId: ID!) {
      endTeamHealth(meetingId: $meetingId) {
        __typename
      }
    }`,
    {meetingId}
  )

const endRetro = (viewer: Viewer, meetingId: string) =>
  send(
    viewer,
    `mutation EndRetro($meetingId: ID!) {
      endRetrospective(meetingId: $meetingId) {
        __typename
      }
    }`,
    {meetingId}
  )

const getShownCheck = async (viewer: Viewer, meetingId: string) => {
  const data = await send(
    viewer,
    `query ShownCheck($meetingId: ID!) {
      viewer {
        meeting(meetingId: $meetingId) {
          ... on RetrospectiveMeeting {
            teamHealthMeeting {
              id
              endedAt
            }
          }
        }
      }
    }`,
    {meetingId}
  )
  const check = data.viewer.meeting.teamHealthMeeting
  return check && {id: check.id as string, isRevealed: !!check.endedAt}
}

test('a retro shows a check started after it, and keeps it once its Team Health phase completes', async () => {
  const viewer = await signUpWithTeamHealthInRetros()
  const {retroId, teamHealthStageId, reflectStageId} = await startRetro(viewer)
  expect(await getShownCheck(viewer, retroId)).toBeNull()

  const checkId = await startCheck(viewer)
  expect(await getShownCheck(viewer, retroId)).toEqual({id: checkId, isRevealed: false})

  await navigate(viewer, retroId, {facilitatorStageId: teamHealthStageId})
  await navigate(viewer, retroId, {
    facilitatorStageId: reflectStageId,
    completedStageId: teamHealthStageId
  })
  await revealCheck(viewer, checkId)
  expect(await getShownCheck(viewer, retroId)).toEqual({id: checkId, isRevealed: true})
})

test('a retro in its Team Health phase keeps the check revealed there', async () => {
  const viewer = await signUpWithTeamHealthInRetros()
  const {retroId, teamHealthStageId} = await startRetro(viewer)
  const checkId = await startCheck(viewer)
  await navigate(viewer, retroId, {facilitatorStageId: teamHealthStageId})

  await revealCheck(viewer, checkId)
  expect(await getShownCheck(viewer, retroId)).toEqual({id: checkId, isRevealed: true})
})

test('a retro yet to reach Team Health doesn’t keep a check revealed before it gets there', async () => {
  const viewer = await signUpWithTeamHealthInRetros()
  const {retroId} = await startRetro(viewer)
  const checkId = await startCheck(viewer)

  await revealCheck(viewer, checkId)
  expect(await getShownCheck(viewer, retroId)).toBeNull()
})

test('a retro that ends after reaching Team Health keeps its check, which stays open', async () => {
  const viewer = await signUpWithTeamHealthInRetros()
  const {retroId, teamHealthStageId} = await startRetro(viewer)
  const checkId = await startCheck(viewer)
  await navigate(viewer, retroId, {facilitatorStageId: teamHealthStageId})

  await endRetro(viewer, retroId)
  expect(await getShownCheck(viewer, retroId)).toEqual({id: checkId, isRevealed: false})
})
