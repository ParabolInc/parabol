import {getUserTeams, sendPublic, signUp} from './common'

test('Retro is named Retro #1 by default', async () => {
  const {userId, cookie} = await signUp()
  const {id: teamId} = (await getUserTeams(userId))[0]

  const newRetro = await sendPublic({
    query: `
      mutation StartRetrospectiveMutation($teamId: ID!, $name: String, $rrule: RRule, $gcalInput: CreateGcalEventInput) {
        startRetrospective(teamId: $teamId, name: $name, rrule: $rrule, gcalInput: $gcalInput) {
          meeting {
            id
            name
          }
        }
      }
    `,
    variables: {
      teamId
    },
    cookie
  })
  expect(newRetro).toMatchObject({
    data: {
      startRetrospective: {
        meeting: {
          id: expect.anything(),
          name: 'Retro #1'
        }
      }
    }
  })
})

test('Single Retro can be named', async () => {
  const {userId, cookie} = await signUp()
  const {id: teamId} = (await getUserTeams(userId))[0]

  const name = 'My Retro'
  const newRetro = await sendPublic({
    query: `
      mutation StartRetrospectiveMutation($teamId: ID!, $name: String, $rrule: RRule, $gcalInput: CreateGcalEventInput) {
        startRetrospective(teamId: $teamId, name: $name, rrule: $rrule, gcalInput: $gcalInput) {
          meeting {
            id
            name
          }
        }
      }
    `,
    variables: {
      teamId,
      name
    },
    cookie
  })
  expect(newRetro).toMatchObject({
    data: {
      startRetrospective: {
        meeting: {
          id: expect.anything(),
          name
        }
      }
    }
  })
})

test('A retro with Team Health is among the team’s active meetings it returns', async () => {
  const {userId, cookie} = await signUp()
  const {id: teamId} = (await getUserTeams(userId))[0]
  const settings = await sendPublic({
    query: `
      query TeamRetroSettings($teamId: ID!) {
        viewer {
          team(teamId: $teamId) {
            meetingSettings(meetingType: retrospective) {
              id
            }
          }
        }
      }
    `,
    variables: {teamId},
    cookie
  })
  const settingsId = settings.data.viewer.team.meetingSettings.id
  await sendPublic({
    query: `
      mutation EnableTeamHealth($settingsId: ID!) {
        setMeetingSettings(settingsId: $settingsId, teamHealthEnabled: true) {
          settings {
            phaseTypes
          }
        }
      }
    `,
    variables: {settingsId},
    cookie
  })
  const newRetro = await sendPublic({
    query: `
      mutation StartRetrospectiveMutation($teamId: ID!) {
        startRetrospective(teamId: $teamId) {
          meeting {
            id
            phases {
              phaseType
            }
          }
          team {
            activeMeetings {
              id
            }
          }
        }
      }
    `,
    variables: {teamId},
    cookie
  })
  const {meeting, team} = newRetro.data.startRetrospective
  expect(meeting.phases.map(({phaseType}: {phaseType: string}) => phaseType)).toContain(
    'TEAM_HEALTH'
  )
  expect(team.activeMeetings).toContainEqual({id: meeting.id})
})
