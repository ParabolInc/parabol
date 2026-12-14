import generateUID from '../../../generateUID'
import getKysely from '../../getKysely'
import expireIntegration from '../expireIntegration'
import removeIntegrations from '../removeIntegrations'
import upsertIntegration from '../upsertIntegration'

const pg = getKysely()
const orgId = `upsertIntegrationOrg|${generateUID()}`
const teamId = `upsertIntegrationTeam|${generateUID()}`
const otherTeamId = `upsertIntegrationTeam|${generateUID()}`
const userId = `upsertIntegrationUser|${generateUID()}`
const teamOwnedProviderIds: number[] = []

type Login = Parameters<typeof upsertIntegration>[1]
type Provider = Login['provider']

const PROVIDER_COLUMNS = ['id', 'service', 'scope', 'authStrategy', 'orgId', 'teamId'] as const

// no real global provider uses this pair, so the row saved here is only this suite's
let globalProvider: Provider

const saveOwnedProvider = async (
  owner: {scope: 'org'; orgId: string} | {scope: 'team'; teamId: string},
  strategy:
    | {service: 'gitlab'; authStrategy: 'oauth2'}
    | {service: 'mattermost' | 'msTeams'; authStrategy: 'webhook'}
) => {
  const provider = await pg
    .insertInto('IntegrationProvider')
    .values({
      ...owner,
      ...strategy,
      ...(strategy.authStrategy === 'webhook'
        ? {webhookUrl: 'https://chat.example.com/hooks/abc'}
        : {clientId: 'client', clientSecret: 'secret', serverBaseUrl: 'https://gitlab.example.com'})
    })
    .returning(PROVIDER_COLUMNS)
    .executeTakeFirstOrThrow()
  teamOwnedProviderIds.push(provider.id)
  return provider
}

const connect = (login: Partial<Login> = {}) =>
  pg.transaction().execute((trx) =>
    upsertIntegration(trx, {
      userId,
      provider: globalProvider,
      teamId,
      isUsedWhereConnected: false,
      providerUserId: 'account1',
      meta: null,
      tokens: {accessToken: 'token', refreshToken: 'refresh', scopes: 'read'},
      ...login
    })
  )

const readLogins = () =>
  pg
    .selectFrom('Integration')
    .select(['id', 'providerUserId', 'isDefault', 'isActive', 'accessToken', 'expiredAt'])
    .where('userId', '=', userId)
    .orderBy('id')
    .execute()

const readLogin = (integrationId: number) =>
  pg
    .selectFrom('Integration')
    .select(['providerUserId', 'isDefault', 'isActive', 'accessToken', 'expiredAt'])
    .where('id', '=', integrationId)
    .executeTakeFirstOrThrow()

const readPlaces = (integrationId: number) =>
  pg
    .selectFrom('IntegrationAssignment')
    .select(['orgId', 'teamId'])
    .where('integrationId', '=', integrationId)
    .orderBy('teamId')
    .execute()

beforeAll(async () => {
  await pg
    .insertInto('User')
    .values({
      id: userId,
      email: `${userId}@example.com`,
      picture: 'https://example.com/pic.png',
      preferredName: 'Login Tester'
    })
    .execute()
  await pg.insertInto('Organization').values({id: orgId, name: 'Upsert Integration Org'}).execute()
  await pg
    .insertInto('Team')
    .values([
      {id: teamId, name: 'Upsert Integration Team', orgId},
      {id: otherTeamId, name: 'Other Integration Team', orgId}
    ])
    .execute()
  globalProvider = await pg
    .insertInto('IntegrationProvider')
    .values({
      service: 'clickup',
      authStrategy: 'pat',
      scope: 'global',
      serverBaseUrl: 'https://clickup.example.com'
    })
    .onConflict((oc) =>
      oc.columns(['orgId', 'teamId', 'service', 'authStrategy']).doUpdateSet({isActive: true})
    )
    .returning(PROVIDER_COLUMNS)
    .executeTakeFirstOrThrow()
})

afterEach(async () => {
  await pg.deleteFrom('Integration').where('userId', '=', userId).execute()
  if (teamOwnedProviderIds.length > 0) {
    await pg
      .deleteFrom('IntegrationProvider')
      .where('id', 'in', teamOwnedProviderIds.splice(0))
      .execute()
  }
})

afterAll(async () => {
  await pg.deleteFrom('IntegrationProvider').where('id', '=', globalProvider.id).execute()
  await pg.deleteFrom('Team').where('orgId', '=', orgId).execute()
  await pg.deleteFrom('Organization').where('id', '=', orgId).execute()
  await pg.deleteFrom('User').where('id', '=', userId).execute()
  await pg.destroy()
})

test('a user’s first login for a service is their default and holds no place', async () => {
  const integrationId = await connect()

  expect(await readLogin(integrationId)).toEqual({
    providerUserId: 'account1',
    isDefault: true,
    isActive: true,
    accessToken: 'token',
    expiredAt: null
  })
  expect(await readPlaces(integrationId)).toEqual([])
})

test('connecting the same account again saves its new tokens on the same login', async () => {
  const integrationId = await connect()

  const reconnectedIntegrationId = await connect({tokens: {accessToken: 'newer-token'}})

  expect(reconnectedIntegrationId).toBe(integrationId)
  expect(await readLogins()).toEqual([
    expect.objectContaining({id: integrationId, accessToken: 'newer-token', isDefault: true})
  ])
})

test('a second account connected from a team is put to use on that team only', async () => {
  const defaultIntegrationId = await connect()

  const secondIntegrationId = await connect({providerUserId: 'account2', teamId: otherTeamId})

  expect(secondIntegrationId).not.toBe(defaultIntegrationId)
  expect(await readLogin(defaultIntegrationId)).toMatchObject({isDefault: true})
  expect(await readLogin(secondIntegrationId)).toMatchObject({isDefault: false, isActive: true})
  expect(await readPlaces(secondIntegrationId)).toEqual([{orgId: null, teamId: otherTeamId}])
  expect(await readPlaces(defaultIntegrationId)).toEqual([])
})

test('an account connected from a team takes that team from the login that held it', async () => {
  await connect()
  const secondIntegrationId = await connect({providerUserId: 'account2'})

  const thirdIntegrationId = await connect({providerUserId: 'account3'})

  expect(await readPlaces(secondIntegrationId)).toEqual([])
  expect(await readPlaces(thirdIntegrationId)).toEqual([{orgId: null, teamId}])
})

test('a login saved before its account id was recorded is adopted by the first account that reports one', async () => {
  const {id: unidentifiedIntegrationId} = await pg
    .insertInto('Integration')
    .values({
      userId,
      providerId: globalProvider.id,
      service: globalProvider.service,
      isDefault: true,
      accessToken: 'token-from-before'
    })
    .returning('id')
    .executeTakeFirstOrThrow()

  const integrationId = await connect()

  expect(integrationId).toBe(unidentifiedIntegrationId)
  expect(await readLogins()).toEqual([
    expect.objectContaining({
      id: unidentifiedIntegrationId,
      providerUserId: 'account1',
      accessToken: 'token',
      isDefault: true
    })
  ])
})

test('an account that reports no id is saved on the user’s one login without an id', async () => {
  const integrationId = await connect({providerUserId: null})

  expect(await connect({providerUserId: null, tokens: {accessToken: 'newer-token'}})).toBe(
    integrationId
  )
  expect(await readLogins()).toEqual([
    expect.objectContaining({providerUserId: null, accessToken: 'newer-token'})
  ])
})

test('an expired default that is connected again is the default again', async () => {
  const integrationId = await connect()
  await expireIntegration(integrationId)
  expect(await readLogin(integrationId)).toMatchObject({isActive: false, isDefault: true})

  expect(await connect({tokens: {accessToken: 'newer-token'}})).toBe(integrationId)

  expect(await readLogin(integrationId)).toEqual({
    providerUserId: 'account1',
    isDefault: true,
    isActive: true,
    accessToken: 'newer-token',
    expiredAt: null
  })
  expect(await readPlaces(integrationId)).toEqual([])
})

test('an expired default gives the role up once another login has taken it', async () => {
  const expiredIntegrationId = await connect()
  await expireIntegration(expiredIntegrationId)

  const newDefaultIntegrationId = await connect({providerUserId: 'account2'})

  expect(await readLogin(newDefaultIntegrationId)).toMatchObject({isDefault: true})
  expect(await readLogin(expiredIntegrationId)).toMatchObject({isActive: false})

  await connect({teamId: otherTeamId})

  expect(await readLogin(expiredIntegrationId)).toMatchObject({isDefault: false, isActive: true})
  expect(await readLogin(newDefaultIntegrationId)).toMatchObject({isDefault: true})
  expect(await readPlaces(expiredIntegrationId)).toEqual([{orgId: null, teamId: otherTeamId}])
})

test('an expired login keeps the team it was used on when it is connected again', async () => {
  await connect()
  const assignedIntegrationId = await connect({providerUserId: 'account2', teamId: otherTeamId})
  await expireIntegration(assignedIntegrationId)

  await connect({providerUserId: 'account2', teamId})

  expect(await readLogin(assignedIntegrationId)).toMatchObject({isActive: true, expiredAt: null})
  const assignedTeamIds = (await readPlaces(assignedIntegrationId)).map((place) => place.teamId)
  expect(assignedTeamIds.sort()).toEqual([otherTeamId, teamId].sort())
})

test('a removed login that is connected again, with no other login, is the default again', async () => {
  const integrationId = await connect()
  await removeIntegrations([integrationId])

  expect(await connect()).toBe(integrationId)

  expect(await readLogin(integrationId)).toMatchObject({isActive: true, isDefault: true})
  expect(await readPlaces(integrationId)).toEqual([])
})

test('a login to an organization’s own OAuth provider is put to use across that organization', async () => {
  const orgProvider = await saveOwnedProvider(
    {scope: 'org', orgId},
    {service: 'gitlab', authStrategy: 'oauth2'}
  )

  const integrationId = await connect({provider: orgProvider})

  expect(await readLogin(integrationId)).toMatchObject({isDefault: false, isActive: true})
  expect(await readPlaces(integrationId)).toEqual([{orgId, teamId: null}])
})

test('a login to a team’s own OAuth provider is put to use on that team', async () => {
  const teamProvider = await saveOwnedProvider(
    {scope: 'team', teamId},
    {service: 'gitlab', authStrategy: 'oauth2'}
  )

  const integrationId = await connect({provider: teamProvider})

  expect(await readLogin(integrationId)).toMatchObject({isDefault: false, isActive: true})
  expect(await readPlaces(integrationId)).toEqual([{orgId: null, teamId}])
})

test.each([
  {label: 'a team’s webhook', owner: {scope: 'team', teamId}, service: 'mattermost'},
  {label: 'an organization’s webhook', owner: {scope: 'org', orgId}, service: 'msTeams'}
] as const)(
  '$label is turned on for the team it was connected from and is never a default',
  async ({owner, service}) => {
    const webhookProvider = await saveOwnedProvider(owner, {service, authStrategy: 'webhook'})

    const integrationId = await connect({
      provider: webhookProvider,
      providerUserId: null,
      tokens: undefined
    })

    expect(await readLogin(integrationId)).toEqual({
      providerUserId: null,
      isDefault: false,
      isActive: true,
      accessToken: null,
      expiredAt: null
    })
    expect(await readPlaces(integrationId)).toEqual([{orgId: null, teamId}])
  }
)

test('a removed login that is connected again is only used where it was connected this time', async () => {
  await connect()
  const removedIntegrationId = await connect({providerUserId: 'account2', teamId: otherTeamId})
  await removeIntegrations([removedIntegrationId])

  await connect({providerUserId: 'account2', teamId})

  expect(await readPlaces(removedIntegrationId)).toEqual([{orgId: null, teamId}])
})

test.each(['gmeet', 'zoom', 'slack'] as const)(
  'a %s login, which only works where it is put to use, is used on the team it was connected from, never everywhere',
  async (service) => {
    const integrationId = await connect({
      provider: {...globalProvider, service},
      isUsedWhereConnected: true
    })

    expect(await readLogin(integrationId)).toMatchObject({isDefault: false, isActive: true})
    expect(await readPlaces(integrationId)).toEqual([{orgId: null, teamId}])
  }
)

test.each(['gmeet', 'zoom', 'slack'] as const)(
  'a %s login connected from the user’s own settings is used nowhere until they choose',
  async (service) => {
    const integrationId = await connect({
      provider: {...globalProvider, service},
      teamId: null,
      isUsedWhereConnected: true
    })

    expect(await readLogin(integrationId)).toMatchObject({isDefault: false, isActive: true})
    expect(await readPlaces(integrationId)).toEqual([])
  }
)

test('a second account connected from the user’s own settings is used nowhere until they choose', async () => {
  const defaultIntegrationId = await connect({teamId: null})

  const secondIntegrationId = await connect({providerUserId: 'account2', teamId: null})

  expect(await readLogin(defaultIntegrationId)).toMatchObject({isDefault: true})
  expect(await readLogin(secondIntegrationId)).toMatchObject({isDefault: false, isActive: true})
  expect(await readPlaces(secondIntegrationId)).toEqual([])
})

test('a login to a team’s own provider connected from the user’s own settings is put to use on that team', async () => {
  const teamProvider = await saveOwnedProvider(
    {scope: 'team', teamId: otherTeamId},
    {service: 'gitlab', authStrategy: 'oauth2'}
  )

  const integrationId = await connect({provider: teamProvider, teamId: null})

  expect(await readLogin(integrationId)).toMatchObject({isDefault: false, isActive: true})
  expect(await readPlaces(integrationId)).toEqual([{orgId: null, teamId: otherTeamId}])
})

test('a login to an organization’s own provider connected from the user’s own settings is put to use across it', async () => {
  const orgProvider = await saveOwnedProvider(
    {scope: 'org', orgId},
    {service: 'gitlab', authStrategy: 'oauth2'}
  )

  const integrationId = await connect({provider: orgProvider, teamId: null})

  expect(await readLogin(integrationId)).toMatchObject({isDefault: false, isActive: true})
  expect(await readPlaces(integrationId)).toEqual([{orgId, teamId: null}])
})
