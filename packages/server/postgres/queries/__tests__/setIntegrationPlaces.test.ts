import generateUID from '../../../generateUID'
import getKysely from '../../getKysely'
import setIntegrationPlaces from '../setIntegrationPlaces'

const pg = getKysely()
const orgId = `setPlacesOrg|${generateUID()}`
const otherOrgId = `setPlacesOrg|${generateUID()}`
const teamId = `setPlacesTeam|${generateUID()}`
const otherTeamId = `setPlacesTeam|${generateUID()}`
const userId = `setPlacesUser|${generateUID()}`
const teammateId = `setPlacesUser|${generateUID()}`
let providerId: number

type Place = {orgId: string} | {teamId: string}
type LoginService = 'azureDevOps' | 'github'

const saveLogin = async (
  providerUserId: string,
  places: Place[] = [],
  owner: {userId: string; service: LoginService} = {userId, service: 'azureDevOps'}
) => {
  const {id: integrationId} = await pg
    .insertInto('Integration')
    .values({...owner, providerId, providerUserId, accessToken: 'token'})
    .returning('id')
    .executeTakeFirstOrThrow()
  if (places.length > 0) {
    await pg
      .insertInto('IntegrationAssignment')
      .values(places.map((place) => ({integrationId, ...owner, ...place})))
      .execute()
  }
  return {id: integrationId, ...owner}
}

const expectPlaces = async (integrationId: number, places: Place[]) => {
  const assignments = await pg
    .selectFrom('IntegrationAssignment')
    .select(['orgId', 'teamId'])
    .where('integrationId', '=', integrationId)
    .execute()
  expect(assignments).toHaveLength(places.length)
  expect(assignments).toEqual(
    expect.arrayContaining(places.map((place) => ({orgId: null, teamId: null, ...place})))
  )
}

beforeAll(async () => {
  await pg
    .insertInto('User')
    .values(
      [userId, teammateId].map((id) => ({
        id,
        email: `${id}@example.com`,
        picture: 'https://example.com/pic.png',
        preferredName: 'Places Tester'
      }))
    )
    .execute()
  await pg
    .insertInto('Organization')
    .values([
      {id: orgId, name: 'Set Places Org'},
      {id: otherOrgId, name: 'Other Set Places Org'}
    ])
    .execute()
  await pg
    .insertInto('Team')
    .values([
      {id: teamId, name: 'Set Places Team', orgId},
      {id: otherTeamId, name: 'Other Set Places Team', orgId}
    ])
    .execute()
  const provider = await pg
    .insertInto('IntegrationProvider')
    .values({
      service: 'azureDevOps',
      authStrategy: 'oauth2',
      scope: 'team',
      teamId,
      clientId: 'client',
      clientSecret: 'secret',
      serverBaseUrl: 'https://dev.azure.example.com'
    })
    .returning('id')
    .executeTakeFirstOrThrow()
  providerId = provider.id
})

afterEach(async () => {
  await pg.deleteFrom('Integration').where('userId', 'in', [userId, teammateId]).execute()
})

afterAll(async () => {
  await pg.deleteFrom('Team').where('id', 'in', [teamId, otherTeamId]).execute()
  await pg.deleteFrom('Organization').where('id', 'in', [orgId, otherOrgId]).execute()
  await pg.deleteFrom('User').where('id', 'in', [userId, teammateId]).execute()
  await pg.destroy()
})

test('a login is used in exactly the organizations and teams given', async () => {
  const login = await saveLogin('account1', [{orgId: otherOrgId}, {teamId}])

  await setIntegrationPlaces(login, [orgId], [otherTeamId])

  await expectPlaces(login.id, [{orgId}, {teamId: otherTeamId}])
})

test('several organizations and teams are saved at once', async () => {
  const login = await saveLogin('account1')

  await setIntegrationPlaces(login, [orgId, otherOrgId], [teamId, otherTeamId])

  await expectPlaces(login.id, [{orgId}, {orgId: otherOrgId}, {teamId}, {teamId: otherTeamId}])
})

test('a place another login held moves to this one, and that login keeps its other places', async () => {
  const otherLogin = await saveLogin('account1', [{orgId}, {teamId}, {teamId: otherTeamId}])
  const login = await saveLogin('account2')

  await setIntegrationPlaces(login, [orgId], [teamId])

  await expectPlaces(login.id, [{orgId}, {teamId}])
  await expectPlaces(otherLogin.id, [{teamId: otherTeamId}])
})

test('empty lists leave the login used nowhere', async () => {
  const login = await saveLogin('account1', [{orgId}, {teamId}])

  await setIntegrationPlaces(login, [], [])

  await expectPlaces(login.id, [])
})

test('a place the login already held and is given again stays with it', async () => {
  const login = await saveLogin('account1', [{orgId}, {teamId}])

  await setIntegrationPlaces(login, [orgId], [teamId])

  await expectPlaces(login.id, [{orgId}, {teamId}])
})

test('the same place under another service or another user is left alone', async () => {
  const otherServiceLogin = await saveLogin('githubAccount', [{orgId}, {teamId}], {
    userId,
    service: 'github'
  })
  const teammateLogin = await saveLogin('teammateAccount', [{orgId}, {teamId}], {
    userId: teammateId,
    service: 'azureDevOps'
  })
  const login = await saveLogin('account1')

  await setIntegrationPlaces(login, [orgId], [teamId])

  await expectPlaces(login.id, [{orgId}, {teamId}])
  await expectPlaces(otherServiceLogin.id, [{orgId}, {teamId}])
  await expectPlaces(teammateLogin.id, [{orgId}, {teamId}])
})
