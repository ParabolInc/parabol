import generateUID from '../generateUID'
import getKysely from '../postgres/getKysely'
import {sendPublic, signUp} from './common'
import {createPersonalAccessToken} from './mcpClient'
import {
  ADD_TEAM,
  ARCHIVE_TEAM,
  joinNewTeam,
  removeMember,
  send,
  type TestUser
} from './notificationFixtures'

afterAll(async () => {
  await getKysely().destroy()
})

const HISTORY_TEAMS = `
  query HistoryTeams {
    viewer {
      historyTeams {
        id
        name
        isArchived
        isViewerOnTeam
      }
    }
  }
`

type HistoryTeam = {id: string; name: string; isArchived: boolean; isViewerOnTeam: boolean}

const historyTeamsOf = async (user: TestUser): Promise<HistoryTeam[]> =>
  (await send(HISTORY_TEAMS, {}, {cookie: user.cookie})).viewer.historyTeams

const addTeam = async (owner: TestUser, name: string, invitees: string[] = []) =>
  (
    await send(
      ADD_TEAM,
      {newTeam: {name, orgId: owner.orgId, isPublic: false}, invitees},
      {cookie: owner.cookie}
    )
  ).addTeam.team.id as string

test('lists current, then archived, then left teams', async () => {
  const viewer = await signUp()
  const owner = await signUp()
  const {teamId: leftTeamId, teammate} = await joinNewTeam(owner, viewer)
  await removeMember({...owner, teamId: leftTeamId}, teammate)
  const archivedTeamId = await addTeam(viewer, `Team ${generateUID()}`)
  await send(ARCHIVE_TEAM, {teamId: archivedTeamId}, {cookie: viewer.cookie})

  const historyTeams = await historyTeamsOf(viewer)

  expect(historyTeams.map(({id}) => id)).toEqual([viewer.teamId, archivedTeamId, leftTeamId])
  expect(historyTeams.find(({id}) => id === leftTeamId)).toMatchObject({
    name: expect.any(String),
    isArchived: false,
    isViewerOnTeam: false
  })
  expect(historyTeams.find(({id}) => id === archivedTeamId)).toMatchObject({isArchived: true})
})

test('teams of one kind are ordered by name, ignoring case', async () => {
  const viewer = await signUp()
  const [bravoTeamId, alphaTeamId, charlieTeamId] = [
    await addTeam(viewer, 'Bravo'),
    await addTeam(viewer, 'alpha'),
    await addTeam(viewer, 'Charlie')
  ]

  const historyTeams = await historyTeamsOf(viewer)

  expect(historyTeams.map(({id}) => id).filter((id) => id !== viewer.teamId)).toEqual([
    alphaTeamId,
    bravoTeamId,
    charlieTeamId
  ])
})

test('a team you were only invited to is not listed', async () => {
  const viewer = await signUp()
  const owner = await signUp()
  const invitedTeamId = await addTeam(owner, `Team ${generateUID()}`, [viewer.email])
  const pendingInvitation = await getKysely()
    .selectFrom('TeamInvitation')
    .select('id')
    .where('teamId', '=', invitedTeamId)
    .where('email', '=', viewer.email)
    .executeTakeFirst()
  expect(pendingInvitation).toBeDefined()

  const historyTeams = await historyTeamsOf(viewer)

  expect(historyTeams.map(({id}) => id)).toEqual([viewer.teamId])
})

test('a personal access token cannot list History teams', async () => {
  const viewer = await signUp()

  const res = await sendPublic({
    query: HISTORY_TEAMS,
    bearerToken: await createPersonalAccessToken(['USERS_READ'], {cookie: viewer.cookie})
  })

  expect(res.errors?.[0]).toMatchObject({
    message: 'This kind of access token cannot do this',
    extensions: {code: 'FORBIDDEN'}
  })
})
