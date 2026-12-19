import generateUID from '../../../generateUID'
import waitUntilBlocking from '../../__tests__/waitUntilBlocking'
import getKysely from '../../getKysely'
import upsertIntegrationProvider from '../upsertIntegrationProvider'

const pg = getKysely()
const orgId = `upsertProviderOrg|${generateUID()}`
const teamId = `upsertProviderTeam|${generateUID()}`
const otherTeamId = `upsertProviderTeam|${generateUID()}`
const userId = `upsertProviderUser|${generateUID()}`
const teammateId = `upsertProviderUser|${generateUID()}`
const savedProviderIds: number[] = []

type Provider = Parameters<typeof upsertIntegrationProvider>[0]

const teamProvider = {
  service: 'gitlab',
  authStrategy: 'oauth2',
  scope: 'team',
  teamId,
  orgId: null,
  clientId: 'client',
  clientSecret: 'secret',
  serverBaseUrl: 'https://gitlab.example.com'
} as const satisfies Provider
const orgProvider = {...teamProvider, scope: 'org', orgId, teamId: null} as const
const oauth1OrgProvider = {
  service: 'jiraServer',
  authStrategy: 'oauth1',
  scope: 'org',
  orgId,
  teamId: null,
  serverBaseUrl: 'https://gitlab.example.com'
} as const satisfies Provider

const saveProvider = async (provider: Provider) => {
  const providerId = await upsertIntegrationProvider(provider)
  savedProviderIds.push(providerId)
  return providerId
}

const saveLogins = async (providerId: number, {service}: Provider) => {
  await pg
    .insertInto('Integration')
    .values(
      [userId, teammateId].map((userId) => ({userId, providerId, service, accessToken: 'token'}))
    )
    .execute()
}

const readLogins = (providerId: number) =>
  pg
    .selectFrom('Integration')
    .select(['isActive', 'expiredAt'])
    .where('providerId', '=', providerId)
    .execute()

const activeLogin = {isActive: true, expiredAt: null}
const inactiveLogin = {isActive: false, expiredAt: null}

beforeAll(async () => {
  await pg
    .insertInto('User')
    .values(
      [userId, teammateId].map((id) => ({
        id,
        email: `${id}@example.com`,
        picture: 'https://example.com/pic.png',
        preferredName: 'Provider Tester'
      }))
    )
    .execute()
  await pg.insertInto('Organization').values({id: orgId, name: 'Upsert Provider Org'}).execute()
  await pg
    .insertInto('Team')
    .values([
      {id: teamId, name: 'Upsert Provider Team', orgId},
      {id: otherTeamId, name: 'Other Provider Team', orgId}
    ])
    .execute()
})

afterEach(async () => {
  await pg.deleteFrom('IntegrationProvider').where('id', 'in', savedProviderIds.splice(0)).execute()
})

afterAll(async () => {
  await pg.deleteFrom('Team').where('orgId', '=', orgId).execute()
  await pg.deleteFrom('Organization').where('id', '=', orgId).execute()
  await pg.deleteFrom('User').where('id', 'in', [userId, teammateId]).execute()
  await pg.destroy()
})

test.each([
  {label: 'a team’s OAuth2 provider', provider: teamProvider},
  {label: 'an org’s OAuth2 provider', provider: orgProvider},
  {label: 'an org’s OAuth1 provider', provider: oauth1OrgProvider}
])('a new server signs everyone out of $label, with no reconnect prompt', async ({provider}) => {
  const providerId = await saveProvider(provider)
  await saveLogins(providerId, provider)

  const newServer = {...provider, serverBaseUrl: 'https://gitlab-new.example.com'}
  expect(await saveProvider(newServer)).toBe(providerId)

  expect(await readLogins(providerId)).toEqual([inactiveLogin, inactiveLogin])
})

test.each([
  'http://gitlab.example.com',
  'https://gitlab.example.com:8443',
  'https://gitlab.example.com/gitlab'
])('%s is a new server', async (serverBaseUrl) => {
  const providerId = await saveProvider(teamProvider)
  await saveLogins(providerId, teamProvider)

  await saveProvider({...teamProvider, serverBaseUrl})

  expect(await readLogins(providerId)).toEqual([inactiveLogin, inactiveLogin])
})

test('adding a removed provider again with a new server signs out any login left on it', async () => {
  const providerId = await saveProvider(teamProvider)
  await saveLogins(providerId, teamProvider)
  await pg
    .updateTable('IntegrationProvider')
    .set({isActive: false})
    .where('id', '=', providerId)
    .execute()

  await saveProvider({...teamProvider, serverBaseUrl: 'https://gitlab-new.example.com'})

  expect(await readLogins(providerId)).toEqual([inactiveLogin, inactiveLogin])
})

test.each([
  {change: 'the client secret', providerOverrides: {}, update: {clientSecret: 'new-secret'}},
  {
    change: 'an added trailing slash',
    providerOverrides: {},
    update: {serverBaseUrl: 'https://gitlab.example.com/'}
  },
  {
    change: 'a removed trailing slash',
    providerOverrides: {serverBaseUrl: 'https://gitlab.example.com/'},
    update: {serverBaseUrl: 'https://gitlab.example.com'}
  }
])('changing only $change keeps everyone signed in', async ({providerOverrides, update}) => {
  const provider = {...teamProvider, ...providerOverrides}
  const providerId = await saveProvider(provider)
  await saveLogins(providerId, provider)

  await saveProvider({...provider, ...update})

  expect(await readLogins(providerId)).toEqual([activeLogin, activeLogin])
})

test('a new server keeps everyone signed in to every other provider', async () => {
  const otherTeamProvider = {...teamProvider, teamId: otherTeamId}
  await saveProvider(teamProvider)
  const otherProviderId = await saveProvider(otherTeamProvider)
  const orgProviderId = await saveProvider(orgProvider)
  await saveLogins(otherProviderId, otherTeamProvider)
  await saveLogins(orgProviderId, orgProvider)

  await saveProvider({...teamProvider, serverBaseUrl: 'https://gitlab-new.example.com'})

  expect(await readLogins(otherProviderId)).toEqual([activeLogin, activeLogin])
  expect(await readLogins(orgProviderId)).toEqual([activeLogin, activeLogin])
})

test.each<{label: string; provider: Provider}>([
  {
    // no real global provider uses this pair, so the row saved here is only this suite's
    label: 'a global provider',
    provider: {
      service: 'zoom',
      authStrategy: 'oauth1',
      scope: 'global',
      serverBaseUrl: 'https://zoom.example.com'
    }
  }
])('a new server keeps $label connected', async ({provider}) => {
  const providerId = await saveProvider(provider)
  await saveLogins(providerId, provider)

  await saveProvider({...provider, serverBaseUrl: 'https://new.example.com'})

  expect(await readLogins(providerId)).toEqual([activeLogin, activeLogin])
})

test('a new server also signs out a login that was still being saved', async () => {
  const providerId = await saveProvider(teamProvider)
  let serverChange: Promise<number> | undefined
  await pg.transaction().execute(async (trx) => {
    await trx
      .selectFrom('IntegrationProvider')
      .select('id')
      .where('id', '=', providerId)
      .forShare()
      .execute()
    await trx
      .insertInto('Integration')
      .values({userId, providerId, service: 'gitlab', accessToken: 'token'})
      .execute()
    serverChange = saveProvider({...teamProvider, serverBaseUrl: 'https://gitlab-new.example.com'})
    await waitUntilBlocking(trx)
  })
  await serverChange

  expect(await readLogins(providerId)).toEqual([inactiveLogin])
})

describe('an org’s Mattermost plugin server', () => {
  const mattermostOrgProvider = {
    service: 'mattermost',
    authStrategy: 'sharedSecret',
    scope: 'org',
    orgId,
    teamId: null,
    serverBaseUrl: 'https://mattermost.example.com'
  } as const satisfies Provider

  const saveChannelLink = async (providerId: number) => {
    const {id: integrationId} = await pg
      .insertInto('Integration')
      .values({
        userId,
        providerId,
        service: 'mattermost',
        providerUserId: 'channel1',
        accessToken: 'channel-token'
      })
      .returning('id')
      .executeTakeFirstOrThrow()
    await pg
      .insertInto('NotificationChannel')
      .values({userId, teamId, service: 'mattermost', integrationId, channelId: 'channel1'})
      .execute()
  }

  const readChannelLinks = (providerId: number) =>
    pg
      .selectFrom('Integration')
      .leftJoin('NotificationChannel', 'NotificationChannel.integrationId', 'Integration.id')
      .select(['Integration.isActive', 'Integration.accessToken', 'NotificationChannel.channelId'])
      .where('Integration.providerId', '=', providerId)
      .execute()

  test('a new server drops the channels the old one issued, with their tokens', async () => {
    const providerId = await saveProvider(mattermostOrgProvider)
    await saveChannelLink(providerId)

    await saveProvider({...mattermostOrgProvider, serverBaseUrl: 'https://evil.example.com'})

    expect(await readChannelLinks(providerId)).toEqual([
      {isActive: false, accessToken: null, channelId: null}
    ])
  })

  test.each(['https://mattermost.example.com', 'https://mattermost.example.com/'])(
    'saving the same server again as %s keeps its channels',
    async (serverBaseUrl) => {
      const providerId = await saveProvider(mattermostOrgProvider)
      await saveChannelLink(providerId)

      await saveProvider({...mattermostOrgProvider, serverBaseUrl})

      expect(await readChannelLinks(providerId)).toEqual([
        {isActive: true, accessToken: 'channel-token', channelId: 'channel1'}
      ])
    }
  )
})
