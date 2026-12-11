import generateUID from '../../generateUID'
import getKysely from '../../postgres/getKysely'
import {
  integrationAuthExpiredAtByServiceTeamAndUserId,
  teamMemberIntegrationAuthsByServiceTeamAndUserId,
  teamMemberIntegrationAuthsByTeamIdAndService
} from '../integrationAuthLoaders'
import type RootDataLoader from '../RootDataLoader'

const pg = getKysely()
const orgId = `authLoadersOrg|${generateUID()}`
const teamId = `authLoadersTeam|${generateUID()}`
const siblingTeamId = `authLoadersTeam|${generateUID()}`
const userId = `authLoadersUser|${generateUID()}`
const teammateId = `authLoadersUser|${generateUID()}`
const parent = {dataLoaderOptions: {}} as unknown as RootDataLoader
const registerNoDependency = () => {}
let gitlabProviderId: number
let mattermostProviderId: number

const saveLogin = async (login: {
  ownerId?: string
  service: 'gitlab' | 'mattermost'
  providerUserId?: string
  isDefault?: boolean
  isActive?: boolean
  expiredAt?: Date
  assignedTeamId?: string
}) => {
  const {ownerId = userId, service, providerUserId, assignedTeamId} = login
  const {isDefault = false, isActive = true, expiredAt = null} = login
  const {id: integrationId} = await pg
    .insertInto('Integration')
    .values({
      userId: ownerId,
      providerId: service === 'gitlab' ? gitlabProviderId : mattermostProviderId,
      service,
      providerUserId,
      isDefault,
      isActive,
      expiredAt,
      ...(service === 'gitlab' && {accessToken: 'token'})
    })
    .returning('id')
    .executeTakeFirstOrThrow()
  if (assignedTeamId) {
    await pg
      .insertInto('IntegrationAssignment')
      .values({integrationId, userId: ownerId, service, teamId: assignedTeamId})
      .execute()
  }
  return integrationId
}

beforeAll(async () => {
  await pg
    .insertInto('User')
    .values(
      [userId, teammateId].map((id) => ({
        id,
        email: `${id}@example.com`,
        picture: 'https://example.com/pic.png',
        preferredName: 'Loader Tester'
      }))
    )
    .execute()
  await pg.insertInto('Organization').values({id: orgId, name: 'Auth Loaders Org'}).execute()
  await pg
    .insertInto('Team')
    .values([
      {id: teamId, name: 'Auth Loaders Team', orgId},
      {id: siblingTeamId, name: 'Sibling Auth Loaders Team', orgId}
    ])
    .execute()
  const providers = await pg
    .insertInto('IntegrationProvider')
    .values([
      {
        service: 'gitlab',
        authStrategy: 'oauth2',
        scope: 'org',
        orgId,
        clientId: 'client',
        clientSecret: 'secret',
        serverBaseUrl: 'https://gitlab.example.com'
      },
      {
        service: 'mattermost',
        authStrategy: 'webhook',
        scope: 'org',
        orgId,
        webhookUrl: 'https://chat.example.com/hooks/abc'
      }
    ])
    .returning(['id', 'service'])
    .execute()
  gitlabProviderId = providers.find((provider) => provider.service === 'gitlab')!.id
  mattermostProviderId = providers.find((provider) => provider.service === 'mattermost')!.id
})

afterEach(async () => {
  await pg.deleteFrom('Integration').where('userId', 'in', [userId, teammateId]).execute()
})

afterAll(async () => {
  await pg.deleteFrom('Team').where('orgId', '=', orgId).execute()
  await pg.deleteFrom('Organization').where('id', '=', orgId).execute()
  await pg.deleteFrom('User').where('id', 'in', [userId, teammateId]).execute()
  await pg.destroy()
})

test('a team whose login expired has no working login and reports when it expired', async () => {
  const defaultIntegrationId = await saveLogin({
    service: 'gitlab',
    providerUserId: 'defaultAccount',
    isDefault: true
  })
  const expiredAt = new Date()
  await saveLogin({
    service: 'gitlab',
    providerUserId: 'expiredAccount',
    isActive: false,
    expiredAt,
    assignedTeamId: teamId
  })
  const authLoader = teamMemberIntegrationAuthsByServiceTeamAndUserId(parent, registerNoDependency)
  const expiredAtLoader = integrationAuthExpiredAtByServiceTeamAndUserId(
    parent,
    registerNoDependency
  )
  const teamKey = {service: 'gitlab' as const, teamId, userId}
  const siblingTeamKey = {...teamKey, teamId: siblingTeamId}

  const [teamAuth, siblingTeamAuth] = await authLoader.loadMany([teamKey, siblingTeamKey])
  const [teamExpiredAt, siblingTeamExpiredAt] = await expiredAtLoader.loadMany([
    teamKey,
    siblingTeamKey
  ])

  expect(teamAuth).toBeNull()
  expect(teamExpiredAt).toEqual(expiredAt)
  expect(siblingTeamAuth).toMatchObject({id: defaultIntegrationId, teamId: siblingTeamId})
  expect(siblingTeamExpiredAt).toBeNull()
})

test('one batch resolves different services and users apart', async () => {
  const gitlabIntegrationId = await saveLogin({service: 'gitlab', isDefault: true})
  const teammateIntegrationId = await saveLogin({
    ownerId: teammateId,
    service: 'gitlab',
    isDefault: true
  })
  const authLoader = teamMemberIntegrationAuthsByServiceTeamAndUserId(parent, registerNoDependency)

  const [gitlabAuth, mattermostAuth, teammateAuth] = await authLoader.loadMany([
    {service: 'gitlab', teamId, userId},
    {service: 'mattermost', teamId, userId},
    {service: 'gitlab', teamId, userId: teammateId}
  ])

  expect(gitlabAuth).toMatchObject({id: gitlabIntegrationId, userId})
  expect(mattermostAuth).toBeNull()
  expect(teammateAuth).toMatchObject({id: teammateIntegrationId, userId: teammateId})
})

test('a webhook is found on the team it was turned on for, whoever turned it on', async () => {
  await saveLogin({service: 'mattermost', assignedTeamId: teamId})
  await saveLogin({ownerId: teammateId, service: 'mattermost', assignedTeamId: teamId})
  const teamLoader = teamMemberIntegrationAuthsByTeamIdAndService(parent)

  const [teamWebhooks, siblingTeamWebhooks, teamGitLabLogins] = await teamLoader.loadMany([
    {teamId, service: 'mattermost'},
    {teamId: siblingTeamId, service: 'mattermost'},
    {teamId, service: 'gitlab'}
  ])

  expect(teamWebhooks).toHaveLength(2)
  expect(teamWebhooks).toEqual(
    expect.arrayContaining([
      expect.objectContaining({providerId: mattermostProviderId, userId}),
      expect.objectContaining({providerId: mattermostProviderId, userId: teammateId})
    ])
  )
  expect(siblingTeamWebhooks).toEqual([])
  expect(teamGitLabLogins).toEqual([])
})

test('a webhook that was turned off is not found on its team', async () => {
  await saveLogin({service: 'mattermost', isActive: false, assignedTeamId: teamId})
  const teamLoader = teamMemberIntegrationAuthsByTeamIdAndService(parent)

  expect(await teamLoader.load({teamId, service: 'mattermost'})).toEqual([])
})
