import generateUID from '../../../generateUID'
import getKysely from '../../getKysely'
import makeIntegrationDefault from '../makeIntegrationDefault'

const pg = getKysely()
const orgId = `makeDefaultOrg|${generateUID()}`
const otherOrgId = `makeDefaultOrg|${generateUID()}`
const thirdOrgId = `makeDefaultOrg|${generateUID()}`
const teamId = `makeDefaultTeam|${generateUID()}`
const userId = `makeDefaultUser|${generateUID()}`
const service = 'azureDevOps'
let providerId: number

type Place = {orgId: string} | {teamId: string}

const saveLogin = async (providerUserId: string, isDefault: boolean, places: Place[] = []) => {
  const {id: integrationId} = await pg
    .insertInto('Integration')
    .values({userId, providerId, service, providerUserId, isDefault, accessToken: 'token'})
    .returning('id')
    .executeTakeFirstOrThrow()
  if (places.length > 0) {
    await pg
      .insertInto('IntegrationAssignment')
      .values(places.map((place) => ({integrationId, userId, service, ...place})))
      .execute()
  }
  return {id: integrationId, userId, service} as const
}

const readIsDefault = async (integrationId: number) => {
  const login = await pg
    .selectFrom('Integration')
    .select('isDefault')
    .where('id', '=', integrationId)
    .executeTakeFirstOrThrow()
  return login.isDefault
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
    .values({
      id: userId,
      email: `${userId}@example.com`,
      picture: 'https://example.com/pic.png',
      preferredName: 'Default Tester'
    })
    .execute()
  await pg
    .insertInto('Organization')
    .values([
      {id: orgId, name: 'Make Default Org'},
      {id: otherOrgId, name: 'Other Make Default Org'},
      {id: thirdOrgId, name: 'Third Make Default Org'}
    ])
    .execute()
  await pg.insertInto('Team').values({id: teamId, name: 'Make Default Team', orgId}).execute()
  const provider = await pg
    .insertInto('IntegrationProvider')
    .values({
      service,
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
  await pg.deleteFrom('Integration').where('userId', '=', userId).execute()
})

afterAll(async () => {
  await pg.deleteFrom('Team').where('id', '=', teamId).execute()
  await pg.deleteFrom('Organization').where('id', 'in', [orgId, otherOrgId, thirdOrgId]).execute()
  await pg.deleteFrom('User').where('id', '=', userId).execute()
  await pg.destroy()
})

test('the previous default gives up the role and keeps the organizations it was serving', async () => {
  const previousDefault = await saveLogin('account1', true)
  const newDefault = await saveLogin('account2', false)

  await makeIntegrationDefault(newDefault, [orgId, otherOrgId])

  expect(await readIsDefault(newDefault.id)).toBe(true)
  expect(await readIsDefault(previousDefault.id)).toBe(false)
  await expectPlaces(previousDefault.id, [{orgId}, {orgId: otherOrgId}])
})

test('an organization that already has a login assigned stays with that login', async () => {
  const previousDefault = await saveLogin('account1', true)
  const newDefault = await saveLogin('account2', false, [{orgId: otherOrgId}])
  const thirdLogin = await saveLogin('account3', false, [{orgId: thirdOrgId}])

  await makeIntegrationDefault(newDefault, [orgId, otherOrgId, thirdOrgId])

  await expectPlaces(previousDefault.id, [{orgId}])
  await expectPlaces(newDefault.id, [{orgId: otherOrgId}])
  await expectPlaces(thirdLogin.id, [{orgId: thirdOrgId}])
  expect(await readIsDefault(thirdLogin.id)).toBe(false)
})

test('the new default keeps the teams and organizations it was assigned', async () => {
  await saveLogin('account1', true)
  const newDefault = await saveLogin('account2', false, [{orgId: otherOrgId}, {teamId}])

  await makeIntegrationDefault(newDefault, [orgId, otherOrgId])

  expect(await readIsDefault(newDefault.id)).toBe(true)
  await expectPlaces(newDefault.id, [{orgId: otherOrgId}, {teamId}])
})

test('a team the previous default was assigned stays with it', async () => {
  const previousDefault = await saveLogin('account1', true, [{teamId}])
  const newDefault = await saveLogin('account2', false)

  await makeIntegrationDefault(newDefault, [orgId])

  await expectPlaces(previousDefault.id, [{orgId}, {teamId}])
})

test('with no default yet, the login becomes the default and nothing else changes', async () => {
  const otherLogin = await saveLogin('account1', false, [{orgId: otherOrgId}])
  const newDefault = await saveLogin('account2', false)

  await makeIntegrationDefault(newDefault, [orgId, otherOrgId])

  expect(await readIsDefault(newDefault.id)).toBe(true)
  expect(await readIsDefault(otherLogin.id)).toBe(false)
  await expectPlaces(newDefault.id, [])
  await expectPlaces(otherLogin.id, [{orgId: otherOrgId}])
})

test('the previous default is left on no organization when the user belongs to none', async () => {
  const previousDefault = await saveLogin('account1', true)
  const newDefault = await saveLogin('account2', false)

  await makeIntegrationDefault(newDefault, [])

  expect(await readIsDefault(newDefault.id)).toBe(true)
  expect(await readIsDefault(previousDefault.id)).toBe(false)
  await expectPlaces(previousDefault.id, [])
})

test('another service’s default is not touched', async () => {
  const {id: otherServiceDefaultId} = await pg
    .insertInto('Integration')
    .values({
      userId,
      providerId,
      service: 'github',
      providerUserId: 'githubAccount',
      isDefault: true,
      accessToken: 'token'
    })
    .returning('id')
    .executeTakeFirstOrThrow()
  await saveLogin('account1', true)
  const newDefault = await saveLogin('account2', false)

  await makeIntegrationDefault(newDefault, [orgId])

  expect(await readIsDefault(otherServiceDefaultId)).toBe(true)
  await expectPlaces(otherServiceDefaultId, [])
})
