import AuthToken from '../database/types/AuthToken'
import getKysely from '../postgres/getKysely'
import encodeAuthToken from '../utils/encodeAuthToken'
import {addOrg, sendPublic, signUp} from './common'

const MOVE_TEAM_TO_ORG = `
  mutation MoveTeamToOrg($teamIds: [ID!]!, $orgId: ID!) {
    moveTeamToOrg(teamIds: $teamIds, orgId: $orgId)
  }
`

const moveTeamToOrg = (cookie: string, teamIds: string[], orgId: string) =>
  sendPublic({query: MOVE_TEAM_TO_ORG, variables: {teamIds, orgId}, cookie})

const moveTeamToOrgAsSuperUser = (
  superUser: {userId: string; teamId: string},
  teamIds: string[],
  orgId: string
) =>
  sendPublic({
    query: MOVE_TEAM_TO_ORG,
    variables: {teamIds, orgId},
    bearerToken: encodeAuthToken(
      new AuthToken({sub: superUser.userId, tms: [superUser.teamId], rol: 'su'})
    )
  })

const getTeamOrgId = async (teamId: string) => {
  const team = await getKysely()
    .selectFrom('Team')
    .select('orgId')
    .where('id', '=', teamId)
    .executeTakeFirstOrThrow()
  return team.orgId
}

test('a billing leader of both organizations moves a team', async () => {
  const {cookie, orgId} = await signUp()
  const {teamId} = await addOrg(cookie)

  const res = await moveTeamToOrg(cookie, [teamId], orgId)

  expect(res.errors).toBeUndefined()
  expect(res.data.moveTeamToOrg).toContain(`${teamId}:`)
  expect(await getTeamOrgId(teamId)).toBe(orgId)
})

test('a team from an organization the viewer does not lead stops the whole move', async () => {
  const [viewer, outsider] = await Promise.all([signUp(), signUp()])
  const {teamId, orgId: sourceOrgId} = await addOrg(viewer.cookie)

  const res = await moveTeamToOrg(viewer.cookie, [teamId, outsider.teamId], viewer.orgId)

  expect(res.data).toBeNull()
  expect(res.errors?.[0]?.extensions?.code).toBe('FORBIDDEN')
  expect(await getTeamOrgId(teamId)).toBe(sourceOrgId)
})

test('a team already on the organization stops the whole move', async () => {
  const {cookie, orgId, teamId: teamOnOrg} = await signUp()
  const {teamId, orgId: sourceOrgId} = await addOrg(cookie)

  const res = await moveTeamToOrg(cookie, [teamId, teamOnOrg], orgId)

  expect(res.data).toBeNull()
  expect(res.errors).toEqual([
    expect.objectContaining({
      message: `Team ${teamOnOrg} is already on the organization`,
      extensions: expect.objectContaining({code: 'CONFLICT'})
    })
  ])
  expect(await getTeamOrgId(teamId)).toBe(sourceOrgId)
})

test('an unknown team is refused', async () => {
  const {cookie, orgId} = await signUp()

  const res = await moveTeamToOrg(cookie, ['unknownTeam'], orgId)

  expect(res.data).toBeNull()
  expect(res.errors?.[0]?.extensions?.code).toBe('FORBIDDEN')
})

test('a superuser skips the leadership checks but not the request checks', async () => {
  const superUser = await signUp()
  const {orgId} = superUser

  const unknownTeam = await moveTeamToOrgAsSuperUser(superUser, ['unknownTeam'], orgId)
  expect(unknownTeam.errors?.[0]?.message).toBe('Team unknownTeam not found')
  expect(unknownTeam.errors?.[0]?.extensions?.code).toBe('NOT_FOUND')

  const unknownOrg = await moveTeamToOrgAsSuperUser(superUser, [superUser.teamId], 'unknownOrg')
  expect(unknownOrg.errors?.[0]?.extensions?.code).toBe('NOT_FOUND')

  const fortyOneTeamIds = Array.from({length: 41}, (_, idx) => `team${idx}`)
  const tooMany = await moveTeamToOrgAsSuperUser(superUser, fortyOneTeamIds, orgId)
  expect(tooMany.errors?.[0]?.extensions?.code).toBe('BAD_USER_INPUT')
})
