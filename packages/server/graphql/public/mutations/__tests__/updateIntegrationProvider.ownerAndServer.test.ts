import type {GraphQLResolveInfo} from 'graphql'
import IntegrationProviderId from 'parabol-client/shared/gqlIds/IntegrationProviderId'
import TeamMemberId from 'parabol-client/shared/gqlIds/TeamMemberId'
import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import AuthToken from '../../../../database/types/AuthToken'
import {getNewDataLoader} from '../../../../dataloader/getNewDataLoader'
import generateUID from '../../../../generateUID'
import waitUntilBlocking from '../../../../postgres/__tests__/waitUntilBlocking'
import getKysely from '../../../../postgres/getKysely'
import upsertIntegrationProvider from '../../../../postgres/queries/upsertIntegrationProvider'
import publish from '../../../../utils/publish'
import type {GQLContext} from '../../../graphql'
import {MattermostNotifier} from '../../../mutations/helpers/notifications/MattermostNotifier'
import {MSTeamsNotifier} from '../../../mutations/helpers/notifications/MSTeamsNotifier'
import {ResourceGrants} from '../../ResourceGrants'
import type {MutationUpdateIntegrationProviderArgs} from '../../resolverTypes'
import updateIntegrationProvider from '../updateIntegrationProvider'

jest.mock('../../../../utils/publish', () => ({__esModule: true, default: jest.fn()}))
jest.mock('../../../mutations/helpers/notifications/MattermostNotifier', () => ({
  MattermostNotifier: {integrationUpdated: jest.fn()}
}))
jest.mock('../../../mutations/helpers/notifications/MSTeamsNotifier', () => ({
  MSTeamsNotifier: {integrationUpdated: jest.fn()}
}))

const pg = getKysely()
const info = {} as GraphQLResolveInfo
const orgId = `updateProviderOrg|${generateUID()}`
const secondOrgId = `updateProviderOrg|${generateUID()}`
const otherOrgId = `updateProviderOrg|${generateUID()}`
const orgIds = [orgId, secondOrgId, otherOrgId]
const teamId = `updateProviderTeam|${generateUID()}`
const secondTeamId = `updateProviderTeam|${generateUID()}`
const otherTeamId = `updateProviderTeam|${generateUID()}`
const memberId = `updateProviderMember|${generateUID()}`
const orgAdminId = `updateProviderAdmin|${generateUID()}`
const orgAdminOnTeamsId = `updateProviderAdmin|${generateUID()}`
const userIds = [memberId, orgAdminId, orgAdminOnTeamsId]
const savedProviderIds: number[] = []

const member = new AuthToken({sub: memberId, tms: [teamId, secondTeamId]})
const orgAdmin = new AuthToken({sub: orgAdminId, tms: []})
const superUser = new AuthToken({sub: 'updateProviderSuperUser', tms: [], rol: 'su'})

const settings = {
  serverBaseUrl: 'https://gitlab.example.com',
  clientId: 'client',
  clientSecret: 'secret'
}
const newServer = {...settings, serverBaseUrl: 'https://gitlab-new.example.com'}

type Provider = Parameters<typeof upsertIntegrationProvider>[0]
const teamProvider = {
  ...settings,
  service: 'gitlab',
  authStrategy: 'oauth2',
  scope: 'team',
  teamId
} as const satisfies Provider
const orgProvider = {...teamProvider, scope: 'org', orgId, teamId: null} as const
// no real global provider uses this pair, so the row saved here is only this suite's
const globalProvider = {
  ...teamProvider,
  service: 'jiraServer',
  scope: 'global',
  teamId: null
} as const

const resolve = updateIntegrationProvider
if (typeof resolve !== 'function') throw new Error('resolver must be a function')

type Update = Omit<MutationUpdateIntegrationProviderArgs['provider'], 'id'>
type Grants = {orgIds: string[]; teamIds: string[]}
const update = async (
  authToken: AuthToken,
  providerId: number,
  changes: Update,
  grants?: Grants
) => {
  const dataLoader = getNewDataLoader('updateIntegrationProvider.test')
  const resourceGrants =
    grants && new ResourceGrants(authToken.sub, grants.orgIds, grants.teamIds, null, dataLoader)
  const context = {authToken, dataLoader, socketId: 'socket1', resourceGrants} as GQLContext
  const provider = {id: IntegrationProviderId.join(providerId), ...changes}
  try {
    return await resolve({}, {provider}, context, info)
  } finally {
    dataLoader.dispose()
  }
}

const saveProvider = async (provider: Provider) => {
  const providerId = await upsertIntegrationProvider(provider)
  savedProviderIds.push(providerId)
  return providerId
}

const saveProviderAndLogin = async (provider: Provider) => {
  const providerId = await saveProvider(provider)
  const {service} = provider
  await pg
    .insertInto('TeamMemberIntegrationAuth')
    .values({userId: memberId, teamId, providerId, service, accessToken: 'token'})
    .execute()
  return providerId
}

const readProvider = (providerId: number) =>
  pg
    .selectFrom('IntegrationProvider')
    .selectAll()
    .where('id', '=', providerId)
    .executeTakeFirstOrThrow()

const readLogins = (providerId: number) =>
  pg
    .selectFrom('TeamMemberIntegrationAuth')
    .select(['isActive', 'expiredAt'])
    .where('providerId', '=', providerId)
    .execute()

const activeLogin = {isActive: true, expiredAt: null}
const inactiveLogin = {isActive: false, expiredAt: null}

beforeAll(async () => {
  await pg
    .insertInto('User')
    .values(
      userIds.map((id) => ({
        id,
        email: `${id}@example.com`,
        picture: 'https://example.com/pic.png',
        preferredName: 'Provider Tester'
      }))
    )
    .execute()
  await pg
    .insertInto('Organization')
    .values(orgIds.map((id) => ({id, name: 'Update Provider Org'})))
    .execute()
  await pg
    .insertInto('Team')
    .values([
      {id: teamId, name: 'Update Provider Team', orgId},
      {id: secondTeamId, name: 'Second Provider Team', orgId},
      {id: otherTeamId, name: 'Other Provider Team', orgId: otherOrgId}
    ])
    .execute()
  await pg
    .insertInto('TeamMember')
    .values(
      [memberId, orgAdminOnTeamsId].flatMap((userId) =>
        [teamId, secondTeamId].map((teamId) => ({
          id: TeamMemberId.join(teamId, userId),
          teamId,
          userId
        }))
      )
    )
    .execute()
  await pg
    .insertInto('OrganizationUser')
    .values([
      {id: generateUID(), orgId, userId: orgAdminId, role: 'ORG_ADMIN'},
      {id: generateUID(), orgId: secondOrgId, userId: orgAdminId, role: 'ORG_ADMIN'},
      {id: generateUID(), orgId, userId: orgAdminOnTeamsId, role: 'ORG_ADMIN'}
    ])
    .execute()
})

afterEach(async () => {
  await pg.deleteFrom('IntegrationProvider').where('id', 'in', savedProviderIds.splice(0)).execute()
})

afterAll(async () => {
  await pg.deleteFrom('Team').where('orgId', 'in', orgIds).execute()
  await pg.deleteFrom('Organization').where('id', 'in', orgIds).execute()
  await pg.deleteFrom('User').where('id', 'in', userIds).execute()
  await pg.destroy()
})

describe('changing the server', () => {
  test.each<{label: string; viewer: AuthToken; existingProvider: Provider; changes: Update}>([
    {
      label: 'a team’s provider',
      viewer: member,
      existingProvider: teamProvider,
      changes: {}
    },
    {
      label: 'an org’s provider',
      viewer: orgAdmin,
      existingProvider: orgProvider,
      changes: {}
    },
    {
      label: 'a provider that moves to another team',
      viewer: member,
      existingProvider: teamProvider,
      changes: {scope: 'team', teamId: secondTeamId}
    },
    {
      label: 'a provider that moves from a team to its org',
      viewer: superUser,
      existingProvider: teamProvider,
      changes: {scope: 'org', orgId}
    },
    {
      label: 'a global provider that moves to a team',
      viewer: superUser,
      existingProvider: globalProvider,
      changes: {scope: 'team', teamId}
    }
  ])('signs everyone out of $label', async ({viewer, existingProvider, changes}) => {
    const providerId = await saveProviderAndLogin(existingProvider)

    await update(viewer, providerId, {...changes, oAuth2ProviderMetadataInput: newServer})

    expect(await readLogins(providerId)).toEqual([inactiveLogin])
  })

  test('keeps everyone signed in to a provider that stays global', async () => {
    const providerId = await saveProviderAndLogin(globalProvider)

    await update(superUser, providerId, {oAuth2ProviderMetadataInput: newServer})

    expect(await readLogins(providerId)).toEqual([activeLogin])
  })

  test('also signs out a login that was still being saved', async () => {
    const providerId = await saveProvider(teamProvider)
    let serverChange: ReturnType<typeof update> | undefined
    await pg.transaction().execute(async (trx) => {
      await trx
        .selectFrom('IntegrationProvider')
        .select('id')
        .where('id', '=', providerId)
        .forShare()
        .execute()
      await trx
        .insertInto('TeamMemberIntegrationAuth')
        .values({
          userId: memberId,
          teamId,
          providerId,
          service: 'gitlab',
          accessToken: 'token'
        })
        .execute()
      serverChange = update(member, providerId, {oAuth2ProviderMetadataInput: newServer})
      await waitUntilBlocking(trx)
    })
    await serverChange

    expect(await readLogins(providerId)).toEqual([inactiveLogin])
  })
})

test.each<{change: string; changes: Update}>([
  {
    change: 'the client secret',
    changes: {oAuth2ProviderMetadataInput: {...settings, clientSecret: 'new-secret'}}
  },
  {
    change: 'a trailing slash',
    changes: {
      oAuth2ProviderMetadataInput: {...settings, serverBaseUrl: `${settings.serverBaseUrl}/`}
    }
  },
  {
    change: 'the team',
    changes: {scope: 'team', teamId: secondTeamId, oAuth2ProviderMetadataInput: settings}
  }
])('changing only $change keeps everyone signed in', async ({changes}) => {
  const providerId = await saveProviderAndLogin(teamProvider)

  await update(member, providerId, changes)

  expect(await readLogins(providerId)).toEqual([activeLogin])
})

describe('changing the owner', () => {
  const notOnTeam = 'Must be on the team for the integration provider'
  const notOrgAdmin =
    'Must be an organization admin to add an integration provider on organization level'
  const notSuperUser = 'Must be a super user to add a global provider'
  const notGrantedTeam = 'PAT does not grant access to this team'
  const notGrantedOrg = 'PAT does not grant access to this organization'

  const expectRefusal = async (
    viewer: AuthToken,
    existingProvider: Provider,
    changes: Update,
    error: {message: string; code: string},
    grants?: Grants
  ) => {
    const providerId = await saveProviderAndLogin(existingProvider)
    const providerBefore = await readProvider(providerId)

    await expect(
      update(viewer, providerId, {...changes, oAuth2ProviderMetadataInput: newServer}, grants)
    ).rejects.toThrow(
      expect.objectContaining({message: error.message, extensions: {code: error.code}})
    )

    expect(await readProvider(providerId)).toEqual(providerBefore)
    expect(await readLogins(providerId)).toEqual([activeLogin])
    expect(publish).not.toHaveBeenCalled()
  }

  test.each<{
    label: string
    viewer: AuthToken
    existingProvider: Provider
    changes: Update
    message: string
  }>([
    {
      label: 'a team member to send another team',
      viewer: member,
      existingProvider: teamProvider,
      changes: {teamId: otherTeamId},
      message: notOnTeam
    },
    {
      label: 'a team member to send another team with the scope',
      viewer: member,
      existingProvider: teamProvider,
      changes: {scope: 'team', teamId: otherTeamId},
      message: notOnTeam
    },
    {
      label: 'a team member to send a team that does not exist',
      viewer: member,
      existingProvider: teamProvider,
      changes: {teamId: 'missingTeam'},
      message: notOnTeam
    },
    {
      label: 'a team member to update another team’s provider by sending their own team',
      viewer: member,
      existingProvider: {...teamProvider, teamId: otherTeamId},
      changes: {teamId},
      message: notOnTeam
    },
    {
      label: 'a team member to give the provider to their org',
      viewer: member,
      existingProvider: teamProvider,
      changes: {scope: 'org', orgId},
      message: notOrgAdmin
    },
    {
      label: 'a team member to make the provider global',
      viewer: member,
      existingProvider: teamProvider,
      changes: {scope: 'global'},
      message: notSuperUser
    },
    {
      label: 'an org admin to send a team in another org',
      viewer: orgAdmin,
      existingProvider: teamProvider,
      changes: {teamId: otherTeamId},
      message: notOnTeam
    },
    {
      label: 'an org admin to send another org',
      viewer: orgAdmin,
      existingProvider: orgProvider,
      changes: {orgId: otherOrgId},
      message: notOrgAdmin
    },
    {
      label: 'an org admin to update another org’s provider by sending their own org',
      viewer: orgAdmin,
      existingProvider: {...orgProvider, orgId: otherOrgId},
      changes: {orgId},
      message: notOrgAdmin
    }
  ])('does not allow $label', async ({viewer, existingProvider, changes, message}) => {
    await expectRefusal(viewer, existingProvider, changes, {message, code: 'FORBIDDEN'})
  })

  // a limited token's tms lists only the teams it grants, but an org admin's role covers every team in the org
  const teamGrants = {orgIds: [], teamIds: [teamId]}
  const memberTokenForTeam = new AuthToken({sub: memberId, tms: [teamId]})
  const orgAdminTokenForTeam = new AuthToken({sub: orgAdminOnTeamsId, tms: [teamId]})

  test.each<{
    label: string
    viewer: AuthToken
    existingProvider: Provider
    changes: Update
    grants: Grants
    message: string
  }>([
    {
      label: 'one team to move its provider to another of the member’s teams',
      viewer: memberTokenForTeam,
      existingProvider: teamProvider,
      changes: {teamId: secondTeamId},
      grants: teamGrants,
      message: notOnTeam
    },
    {
      label: 'one team to move its provider to another of the org admin’s teams',
      viewer: orgAdminTokenForTeam,
      existingProvider: teamProvider,
      changes: {teamId: secondTeamId},
      grants: teamGrants,
      message: notGrantedTeam
    },
    {
      label: 'one team to take the provider of another of the org admin’s teams',
      viewer: orgAdminTokenForTeam,
      existingProvider: {...teamProvider, teamId: secondTeamId},
      changes: {teamId},
      grants: teamGrants,
      message: notGrantedTeam
    },
    {
      label: 'one org to move its provider to another org',
      viewer: orgAdmin,
      existingProvider: orgProvider,
      changes: {orgId: secondOrgId},
      grants: {orgIds: [orgId], teamIds: []},
      message: notGrantedOrg
    }
  ])('does not allow a token limited to $label', async (testCase) => {
    const {viewer, existingProvider, changes, grants, message} = testCase
    await expectRefusal(viewer, existingProvider, changes, {message, code: 'FORBIDDEN'}, grants)
  })

  test.each<{label: string; existingProvider: Provider; changes: Update; message: string}>([
    {
      label: 'a team provider without a team',
      existingProvider: orgProvider,
      changes: {scope: 'team'},
      message: 'Team providers must have a `teamId`'
    },
    {
      label: 'an org provider without an org',
      existingProvider: teamProvider,
      changes: {scope: 'org'},
      message: 'Organization providers must have an `orgId` and no `teamId`'
    },
    {
      label: 'an org provider with a team',
      existingProvider: teamProvider,
      changes: {scope: 'org', orgId, teamId},
      message: 'Organization providers must have an `orgId` and no `teamId`'
    },
    {
      label: 'a global provider with a team',
      existingProvider: teamProvider,
      changes: {scope: 'global', teamId},
      message: 'Global providers must not have an `orgId` nor `teamId`'
    }
  ])('does not allow $label', async ({existingProvider, changes, message}) => {
    await expectRefusal(superUser, existingProvider, changes, {message, code: 'BAD_USER_INPUT'})
  })

  type Owner = {scope: Provider['scope']; teamId: string | null; orgId: string | null}
  const ownedByTeam = (teamId: string): Owner => ({scope: 'team', teamId, orgId: null})
  const ownedByOrg = (orgId: string): Owner => ({scope: 'org', teamId: null, orgId})
  const ownedByAll: Owner = {scope: 'global', teamId: null, orgId: null}

  test.each<{
    label: string
    viewer: AuthToken
    existingProvider: Provider
    changes: Update
    owner: Owner
    grants?: Grants
  }>([
    {
      label: 'a team member to update only the settings',
      viewer: member,
      existingProvider: teamProvider,
      changes: {},
      owner: ownedByTeam(teamId)
    },
    {
      label: 'a token limited to one team to update only the settings',
      viewer: memberTokenForTeam,
      existingProvider: teamProvider,
      changes: {},
      owner: ownedByTeam(teamId),
      grants: teamGrants
    },
    {
      label: 'a team member to move the provider to another of their teams',
      viewer: member,
      existingProvider: teamProvider,
      changes: {teamId: secondTeamId},
      owner: ownedByTeam(secondTeamId)
    },
    {
      label: 'an org admin to update the provider of a team they are not on',
      viewer: orgAdmin,
      existingProvider: teamProvider,
      changes: {},
      owner: ownedByTeam(teamId)
    },
    {
      label: 'an org admin to update only the settings',
      viewer: orgAdmin,
      existingProvider: orgProvider,
      changes: {},
      owner: ownedByOrg(orgId)
    },
    {
      label: 'an org admin to move the provider to another org they manage',
      viewer: orgAdmin,
      existingProvider: orgProvider,
      changes: {orgId: secondOrgId},
      owner: ownedByOrg(secondOrgId)
    },
    {
      label: 'an org admin to move the provider from a team to the org',
      viewer: orgAdmin,
      existingProvider: teamProvider,
      changes: {scope: 'org', orgId},
      owner: ownedByOrg(orgId)
    },
    {
      label: 'an org admin to move the provider from the org to a team',
      viewer: orgAdmin,
      existingProvider: orgProvider,
      changes: {scope: 'team', teamId},
      owner: ownedByTeam(teamId)
    },
    {
      label: 'a super user to move the provider to a team they are not on',
      viewer: superUser,
      existingProvider: teamProvider,
      changes: {teamId: otherTeamId},
      owner: ownedByTeam(otherTeamId)
    },
    {
      label: 'a super user to update a global provider',
      viewer: superUser,
      existingProvider: globalProvider,
      changes: {},
      owner: ownedByAll
    },
    {
      label: 'a super user to make a provider global',
      viewer: superUser,
      existingProvider: {...globalProvider, scope: 'team', teamId},
      changes: {scope: 'global'},
      owner: ownedByAll
    }
  ])('allows $label', async ({viewer, existingProvider, changes, owner, grants}) => {
    const providerId = await saveProvider(existingProvider)

    const settingsAndOwner = {...changes, oAuth2ProviderMetadataInput: newServer}
    const res = await update(viewer, providerId, settingsAndOwner, grants)

    expect(res).toMatchObject({providerId})
    expect(await readProvider(providerId)).toMatchObject({...owner, ...newServer})
  })
})

describe.each([
  {service: 'mattermost', notifier: MattermostNotifier},
  {service: 'msTeams', notifier: MSTeamsNotifier}
] as const)('changing a $service webhook', ({service, notifier}) => {
  const teamWebhook = {
    service,
    authStrategy: 'webhook',
    scope: 'team',
    teamId,
    webhookUrl: 'https://chat.example.com/hooks/old'
  } as const satisfies Provider
  const orgWebhook = {...teamWebhook, scope: 'org', orgId, teamId: null} as const

  test.each<{
    label: string
    viewer: AuthToken
    existingProvider: Provider
    changes: Update
    notifiedTeamIds: string[]
    publishedOrgIds: string[]
  }>([
    {
      label: 'notifies its team when sent as the current client does',
      viewer: member,
      existingProvider: teamWebhook,
      changes: {scope: 'team', teamId},
      notifiedTeamIds: [teamId],
      publishedOrgIds: []
    },
    {
      label: 'notifies the new team when it moves to another team',
      viewer: member,
      existingProvider: teamWebhook,
      changes: {teamId: secondTeamId},
      notifiedTeamIds: [secondTeamId],
      publishedOrgIds: []
    },
    {
      label: 'publishes nothing to an org sent for a team’s webhook',
      viewer: member,
      existingProvider: teamWebhook,
      changes: {orgId: otherOrgId},
      notifiedTeamIds: [teamId],
      publishedOrgIds: []
    },
    {
      label: 'does not notify a team sent for an org’s webhook',
      viewer: orgAdmin,
      existingProvider: orgWebhook,
      changes: {teamId: otherTeamId},
      notifiedTeamIds: [],
      publishedOrgIds: [orgId]
    },
    {
      label: 'publishes to the org and notifies no team when it moves to the org',
      viewer: orgAdmin,
      existingProvider: teamWebhook,
      changes: {scope: 'org', orgId},
      notifiedTeamIds: [],
      publishedOrgIds: [orgId]
    },
    {
      label: 'notifies the team and publishes to no org when it moves to a team',
      viewer: orgAdmin,
      existingProvider: orgWebhook,
      changes: {scope: 'team', teamId},
      notifiedTeamIds: [teamId],
      publishedOrgIds: []
    }
  ])('$label', async ({viewer, existingProvider, changes, notifiedTeamIds, publishedOrgIds}) => {
    const providerId = await saveProvider(existingProvider)

    const webhookUrl = 'https://chat.example.com/hooks/new'
    await update(viewer, providerId, {...changes, webhookProviderMetadataInput: {webhookUrl}})

    expect(await readProvider(providerId)).toMatchObject({webhookUrl})
    const notifications = jest.mocked(notifier.integrationUpdated).mock.calls
    expect(notifications.map(([_dataLoader, notifiedTeamId]) => notifiedTeamId)).toEqual(
      notifiedTeamIds
    )
    const publishedChannels = jest.mocked(publish).mock.calls.map(([topic, id]) => [topic, id])
    expect(publishedChannels).toEqual(
      publishedOrgIds.map((publishedOrgId) => [SubscriptionChannel.ORGANIZATION, publishedOrgId])
    )
  })
})
