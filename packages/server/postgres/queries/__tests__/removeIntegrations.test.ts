import generateUID from '../../../generateUID'
import getKysely from '../../getKysely'
import removeIntegrationFromTeam from '../removeIntegrationFromTeam'
import removeIntegrations from '../removeIntegrations'

const pg = getKysely()
const orgId = `removeIntegrationsOrg|${generateUID()}`
const teamId = `removeIntegrationsTeam|${generateUID()}`
const otherTeamId = `removeIntegrationsTeam|${generateUID()}`
const userId = `removeIntegrationsUser|${generateUID()}`
let providerId: number

const saveLogin = async (
  providerUserId: string,
  place: {orgId: string} | {teamId: string},
  isDefault = false
) => {
  const {id: integrationId} = await pg
    .insertInto('Integration')
    .values({
      userId,
      providerId,
      service: 'azureDevOps',
      providerUserId,
      isDefault,
      accessToken: 'token',
      refreshToken: 'refresh',
      accessTokenSecret: 'token-secret',
      scopes: 'vso.work',
      meta: JSON.stringify({cloudIds: ['site']})
    })
    .returning('id')
    .executeTakeFirstOrThrow()
  await pg
    .insertInto('IntegrationAssignment')
    .values({integrationId, userId, service: 'azureDevOps', ...place})
    .execute()
  await pg
    .insertInto('IntegrationRepoAccess')
    .values({integrationId, teamId, meta: JSON.stringify({repoAccess: 'all'})})
    .execute()
  return integrationId
}

const readLogin = (integrationId: number) =>
  pg
    .selectFrom('Integration')
    .select([
      'isActive',
      'isDefault',
      'accessToken',
      'refreshToken',
      'accessTokenSecret',
      'meta',
      'expiredAt',
      'providerUserId'
    ])
    .where('id', '=', integrationId)
    .executeTakeFirst()

const countPlaces = async (integrationId: number) => {
  const assignments = await pg
    .selectFrom('IntegrationAssignment')
    .select('id')
    .where('integrationId', '=', integrationId)
    .execute()
  const repoAccesses = await pg
    .selectFrom('IntegrationRepoAccess')
    .select('teamId')
    .where('integrationId', '=', integrationId)
    .execute()
  return {assignmentCount: assignments.length, repoAccessCount: repoAccesses.length}
}

beforeAll(async () => {
  await pg
    .insertInto('User')
    .values({
      id: userId,
      email: `${userId}@example.com`,
      picture: 'https://example.com/pic.png',
      preferredName: 'Removal Tester'
    })
    .execute()
  await pg.insertInto('Organization').values({id: orgId, name: 'Remove Integrations Org'}).execute()
  await pg
    .insertInto('Team')
    .values([
      {id: teamId, name: 'Remove Integrations Team', orgId},
      {id: otherTeamId, name: 'Other Remove Integrations Team', orgId}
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
  await pg.deleteFrom('Integration').where('userId', '=', userId).execute()
})

afterAll(async () => {
  await pg.deleteFrom('Team').where('id', 'in', [teamId, otherTeamId]).execute()
  await pg.deleteFrom('Organization').where('id', '=', orgId).execute()
  await pg.deleteFrom('User').where('id', '=', userId).execute()
  await pg.destroy()
})

test('a removed login loses its tokens and repo choices, and keeps its row and places for reports', async () => {
  const removedIntegrationId = await saveLogin('removedAccount', {orgId}, true)

  await removeIntegrations([removedIntegrationId])

  expect(await readLogin(removedIntegrationId)).toEqual({
    isActive: false,
    isDefault: true,
    accessToken: null,
    refreshToken: null,
    accessTokenSecret: null,
    meta: null,
    expiredAt: null,
    providerUserId: 'removedAccount'
  })
  expect(await countPlaces(removedIntegrationId)).toEqual({assignmentCount: 1, repoAccessCount: 0})
})

test('a removed login that had expired is no longer reported as expired', async () => {
  const removedIntegrationId = await saveLogin('removedAccount', {orgId})
  await pg
    .updateTable('Integration')
    .set({isActive: false, expiredAt: new Date()})
    .where('id', '=', removedIntegrationId)
    .execute()

  await removeIntegrations([removedIntegrationId])

  expect(await readLogin(removedIntegrationId)).toMatchObject({isActive: false, expiredAt: null})
})

test('the user’s other logins are left as they were', async () => {
  const removedIntegrationId = await saveLogin('removedAccount', {orgId})
  const keptIntegrationId = await saveLogin('keptAccount', {teamId}, true)

  await removeIntegrations([removedIntegrationId])

  expect(await readLogin(keptIntegrationId)).toMatchObject({
    isActive: true,
    isDefault: true,
    accessToken: 'token',
    refreshToken: 'refresh',
    meta: {cloudIds: ['site']}
  })
  expect(await countPlaces(keptIntegrationId)).toEqual({assignmentCount: 1, repoAccessCount: 1})
})

test('removing no logins changes nothing', async () => {
  const keptIntegrationId = await saveLogin('keptAccount', {teamId})

  await removeIntegrations([])

  expect(await readLogin(keptIntegrationId)).toMatchObject({isActive: true, accessToken: 'token'})
})

test('a webhook turned off for one team stays on for the other teams that use it', async () => {
  const webhookIntegrationId = await saveLogin('webhook', {teamId})
  await pg
    .insertInto('IntegrationAssignment')
    .values({
      integrationId: webhookIntegrationId,
      userId,
      service: 'azureDevOps',
      teamId: otherTeamId
    })
    .execute()

  await removeIntegrationFromTeam(webhookIntegrationId, teamId)

  expect(await readLogin(webhookIntegrationId)).toMatchObject({isActive: true})
  expect(await countPlaces(webhookIntegrationId)).toMatchObject({assignmentCount: 1})

  await removeIntegrationFromTeam(webhookIntegrationId, otherTeamId)

  expect(await readLogin(webhookIntegrationId)).toMatchObject({isActive: false, accessToken: null})
})

test('a default login that leaves the one team it was also assigned to stays connected', async () => {
  const defaultIntegrationId = await saveLogin('defaultAccount', {teamId}, true)

  await removeIntegrationFromTeam(defaultIntegrationId, teamId)

  expect(await readLogin(defaultIntegrationId)).toMatchObject({isActive: true, isDefault: true})
  expect(await countPlaces(defaultIntegrationId)).toMatchObject({assignmentCount: 0})
})
