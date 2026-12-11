import IntegrationProviderId from '../../client/shared/gqlIds/IntegrationProviderId'
import getKysely from '../postgres/getKysely'
import expireIntegration from '../postgres/queries/expireIntegration'
import {addTeammate, createPatBearerToken, sendPublic, signUp} from './common'

const VIEWER_INTEGRATIONS = `
  query ViewerIntegrations {
    viewer {
      integrations {
        id
        service
        accountName
        isDefault
        expiredAt
        organizations {
          id
        }
        teams {
          id
        }
      }
      integrationProviders {
        id
        service
      }
    }
  }
`

const TEAMMATE_INTEGRATIONS = `
  query TeammateIntegrations($teamId: ID!) {
    viewer {
      team(teamId: $teamId) {
        teamMembers {
          user {
            id
            integrations {
              id
              accountName
            }
          }
        }
      }
    }
  }
`

const UPDATE_INTEGRATION = `
  mutation UpdateIntegration(
    $integrationId: ID!
    $isDefault: Boolean
    $orgIds: [ID!]
    $teamIds: [ID!]
  ) {
    updateIntegration(
      integrationId: $integrationId
      isDefault: $isDefault
      orgIds: $orgIds
      teamIds: $teamIds
    ) {
      integration {
        id
        isDefault
        organizations {
          id
        }
        teams {
          id
        }
      }
      user {
        integrations {
          id
          isDefault
        }
      }
    }
  }
`

const REMOVE_INTEGRATION = `
  mutation RemoveIntegration($integrationId: ID!) {
    removeIntegration(integrationId: $integrationId) {
      user {
        integrations {
          id
        }
      }
    }
  }
`

const ADD_INTEGRATION = `
  mutation AddIntegration($providerId: ID!, $teamId: ID) {
    addIntegration(providerId: $providerId, teamId: $teamId) {
      integration {
        id
      }
    }
  }
`

interface ViewerIntegration {
  id: string
  service: string
  accountName: string | null
  isDefault: boolean
  expiredAt: string | null
  organizations: {id: string}[]
  teams: {id: string}[]
}

const DEFAULT_ACCOUNT = 'default@example.com'
const SECOND_ACCOUNT = 'second@example.com'

const pg = getKysely()

const saveGlobalLinearProvider = async () => {
  const provider = await pg
    .insertInto('IntegrationProvider')
    .values({
      service: 'linear',
      authStrategy: 'oauth2',
      scope: 'global',
      clientId: 'test-client',
      clientSecret: 'test-secret',
      serverBaseUrl: 'https://linear.app'
    })
    .onConflict((oc) =>
      oc.columns(['orgId', 'teamId', 'service', 'authStrategy']).doUpdateSet({isActive: true})
    )
    .returning('id')
    .executeTakeFirstOrThrow()
  return provider.id
}

const saveLinearLogin = async (userId: string, accountName: string, isDefault: boolean) => {
  const providerId = await saveGlobalLinearProvider()
  const {id: integrationId} = await pg
    .insertInto('Integration')
    .values({
      userId,
      providerId,
      service: 'linear',
      providerUserId: `${accountName}-${userId}`,
      accountName,
      isDefault,
      accessToken: 'test-token',
      refreshToken: 'test-refresh-token'
    })
    .returning('id')
    .executeTakeFirstOrThrow()
  return integrationId
}

const saveTeamWebhookProvider = async (teamId: string) => {
  const provider = await pg
    .insertInto('IntegrationProvider')
    .values({
      service: 'mattermost',
      authStrategy: 'webhook',
      scope: 'team',
      teamId,
      webhookUrl: 'https://chat.example.com/hooks/abc'
    })
    .returning('id')
    .executeTakeFirstOrThrow()
  return provider.id
}

const saveTeamGitLabProvider = async (teamId: string) => {
  const provider = await pg
    .insertInto('IntegrationProvider')
    .values({
      service: 'gitlab',
      authStrategy: 'oauth2',
      scope: 'team',
      teamId,
      clientId: 'test-client',
      clientSecret: 'test-secret',
      serverBaseUrl: 'https://gitlab.example.com'
    })
    .returning('id')
    .executeTakeFirstOrThrow()
  return provider.id
}

const signUpWithTwoLogins = async () => {
  const viewer = await signUp()
  const defaultIntegrationDbId = await saveLinearLogin(viewer.userId, DEFAULT_ACCOUNT, true)
  const secondIntegrationDbId = await saveLinearLogin(viewer.userId, SECOND_ACCOUNT, false)
  return {...viewer, defaultIntegrationDbId, secondIntegrationDbId}
}

const readViewer = async (cookie: string) => {
  const res = await sendPublic({query: VIEWER_INTEGRATIONS, cookie})
  expect(res.errors).toBeUndefined()
  return res.data.viewer as {
    integrations: ViewerIntegration[]
    integrationProviders: {id: string; service: string}[]
  }
}

const readLogins = async (cookie: string) => {
  const {integrations} = await readViewer(cookie)
  const findLogin = (accountName: string) => {
    const login = integrations.find((integration) => integration.accountName === accountName)
    if (!login) throw new Error(`${accountName} is not one of the viewer's logins`)
    return login
  }
  return {
    integrations,
    defaultLogin: findLogin(DEFAULT_ACCOUNT),
    secondLogin: findLogin(SECOND_ACCOUNT)
  }
}

const updateIntegration = (
  cookie: string,
  variables: {integrationId: string; isDefault?: boolean; orgIds?: string[]; teamIds?: string[]}
) => sendPublic({query: UPDATE_INTEGRATION, variables, cookie})

const removeIntegration = (cookie: string, integrationId: string) =>
  sendPublic({query: REMOVE_INTEGRATION, variables: {integrationId}, cookie})

test('the viewer reads their login and the providers they can connect', async () => {
  const {userId, cookie} = await signUp()
  const providerId = await saveGlobalLinearProvider()
  await saveLinearLogin(userId, DEFAULT_ACCOUNT, true)

  const {integrations, integrationProviders} = await readViewer(cookie)

  expect(integrations).toEqual([
    {
      id: expect.stringMatching(/^integration:\d+$/),
      service: 'linear',
      accountName: DEFAULT_ACCOUNT,
      isDefault: true,
      expiredAt: null,
      organizations: [],
      teams: []
    }
  ])
  expect(integrationProviders).toContainEqual({
    id: IntegrationProviderId.join(providerId),
    service: 'linear'
  })
})

test('the providers the viewer can connect include their own team’s and not another team’s', async () => {
  const {teamId, cookie} = await signUp()
  const stranger = await signUp()
  const ownTeamProviderId = await saveTeamGitLabProvider(teamId)
  const strangerTeamProviderId = await saveTeamGitLabProvider(stranger.teamId)

  const {integrationProviders} = await readViewer(cookie)

  const providerIds = integrationProviders.map(({id}) => id)
  expect(providerIds).toContain(IntegrationProviderId.join(ownTeamProviderId))
  expect(providerIds).not.toContain(IntegrationProviderId.join(strangerTeamProviderId))
})

test('a login’s id does not give away its database id', async () => {
  const {userId, cookie} = await signUp()
  const integrationDbId = await saveLinearLogin(userId, DEFAULT_ACCOUNT, true)

  const {integrations} = await readViewer(cookie)

  expect(integrations[0]!.id).not.toBe(`integration:${integrationDbId}`)
})

test('a webhook a team turned on is not one of the viewer’s logins or providers', async () => {
  const {userId, teamId, cookie} = await signUp()
  const webhookProviderId = await saveTeamWebhookProvider(teamId)
  const {id: webhookIntegrationId} = await pg
    .insertInto('Integration')
    .values({userId, providerId: webhookProviderId, service: 'mattermost'})
    .returning('id')
    .executeTakeFirstOrThrow()
  await pg
    .insertInto('IntegrationAssignment')
    .values({integrationId: webhookIntegrationId, userId, service: 'mattermost', teamId})
    .execute()

  const {integrations, integrationProviders} = await readViewer(cookie)

  expect(integrations).toEqual([])
  expect(integrationProviders.map(({service}) => service)).not.toContain('mattermost')
})

test('an expired login stays on the list with when it expired, and is not the default until reconnected', async () => {
  const {userId, cookie} = await signUp()
  const integrationDbId = await saveLinearLogin(userId, DEFAULT_ACCOUNT, true)
  const expiredAfter = Date.now() - 1000
  await expireIntegration(integrationDbId)

  const {integrations} = await readViewer(cookie)

  expect(integrations).toHaveLength(1)
  const [expiredLogin] = integrations
  expect(expiredLogin).toMatchObject({accountName: DEFAULT_ACCOUNT, isDefault: false})
  expect(new Date(expiredLogin!.expiredAt!).getTime()).toBeGreaterThanOrEqual(expiredAfter)
})

test('a teammate cannot read the viewer’s logins', async () => {
  const {userId, teamId} = await signUp()
  await saveLinearLogin(userId, DEFAULT_ACCOUNT, true)
  const teammate = await addTeammate(teamId)

  const res = await sendPublic({
    query: TEAMMATE_INTEGRATIONS,
    variables: {teamId},
    bearerToken: teammate.bearerToken
  })

  expect(res.errors).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        extensions: expect.objectContaining({code: 'FORBIDDEN'}),
        path: expect.arrayContaining(['integrations'])
      })
    ])
  )
  expect(JSON.stringify(res.data)).not.toContain(DEFAULT_ACCOUNT)
})

test('another user cannot move or remove the viewer’s login, and nothing changes', async () => {
  const owner = await signUpWithTwoLogins()
  const {secondLogin} = await readLogins(owner.cookie)
  const otherUser = await signUp()

  const madeDefault = await updateIntegration(otherUser.cookie, {
    integrationId: secondLogin.id,
    isDefault: true
  })
  const placed = await updateIntegration(otherUser.cookie, {
    integrationId: secondLogin.id,
    orgIds: [otherUser.orgId],
    teamIds: [otherUser.teamId]
  })
  const removed = await removeIntegration(otherUser.cookie, secondLogin.id)

  for (const refused of [madeDefault, placed, removed]) {
    expect(refused.data).toBeNull()
    expect(refused.errors).toMatchObject([{extensions: {code: 'FORBIDDEN'}}])
  }
  const loginsAfter = await readLogins(owner.cookie)
  expect(loginsAfter.integrations).toHaveLength(2)
  expect(loginsAfter.defaultLogin).toMatchObject({isDefault: true, organizations: [], teams: []})
  expect(loginsAfter.secondLogin).toMatchObject({isDefault: false, organizations: [], teams: []})
  const savedLogin = await pg
    .selectFrom('Integration')
    .select(['isActive', 'accessToken'])
    .where('id', '=', owner.secondIntegrationDbId)
    .executeTakeFirstOrThrow()
  expect(savedLogin).toEqual({isActive: true, accessToken: 'test-token'})
})

test('a made-up login id is refused', async () => {
  const {cookie} = await signUpWithTwoLogins()

  const updated = await updateIntegration(cookie, {
    integrationId: 'integration:1',
    isDefault: true
  })
  const removed = await removeIntegration(cookie, 'notAnId')

  for (const refused of [updated, removed]) {
    expect(refused.data).toBeNull()
    expect(refused.errors).toHaveLength(1)
  }
  expect((await readLogins(cookie)).defaultLogin.isDefault).toBe(true)
})

test('making a second login the default swaps the role and leaves the old default on the viewer’s organization', async () => {
  const {cookie, orgId} = await signUpWithTwoLogins()
  const {secondLogin} = await readLogins(cookie)

  const res = await updateIntegration(cookie, {integrationId: secondLogin.id, isDefault: true})

  expect(res.errors).toBeUndefined()
  expect(res.data.updateIntegration.integration).toEqual({
    id: secondLogin.id,
    isDefault: true,
    organizations: [],
    teams: []
  })
  const loginsAfter = await readLogins(cookie)
  expect(loginsAfter.secondLogin).toMatchObject({isDefault: true, organizations: [], teams: []})
  expect(loginsAfter.defaultLogin).toMatchObject({
    isDefault: false,
    organizations: [{id: orgId}],
    teams: []
  })
  expect(res.data.updateIntegration.user.integrations).toEqual(
    expect.arrayContaining([
      {id: secondLogin.id, isDefault: true},
      {id: loginsAfter.defaultLogin.id, isDefault: false}
    ])
  )
})

test('a login is put to use in the organizations and teams the viewer picks', async () => {
  const {cookie, orgId, teamId} = await signUpWithTwoLogins()
  const {secondLogin} = await readLogins(cookie)

  const res = await updateIntegration(cookie, {
    integrationId: secondLogin.id,
    orgIds: [orgId],
    teamIds: [teamId]
  })

  expect(res.errors).toBeUndefined()
  expect(res.data.updateIntegration.integration).toEqual({
    id: secondLogin.id,
    isDefault: false,
    organizations: [{id: orgId}],
    teams: [{id: teamId}]
  })
  const loginsAfter = await readLogins(cookie)
  expect(loginsAfter.defaultLogin).toMatchObject({isDefault: true, organizations: [], teams: []})
  expect(loginsAfter.secondLogin).toMatchObject({
    isDefault: false,
    organizations: [{id: orgId}],
    teams: [{id: teamId}]
  })

  const cleared = await updateIntegration(cookie, {integrationId: secondLogin.id})

  expect(cleared.errors).toBeUndefined()
  expect((await readLogins(cookie)).secondLogin).toMatchObject({organizations: [], teams: []})
})

test('a login cannot be put to use in an organization or team the viewer is not in', async () => {
  const {cookie} = await signUpWithTwoLogins()
  const {secondLogin} = await readLogins(cookie)
  const stranger = await signUp()

  const placedInOrg = await updateIntegration(cookie, {
    integrationId: secondLogin.id,
    orgIds: [stranger.orgId]
  })
  const placedOnTeam = await updateIntegration(cookie, {
    integrationId: secondLogin.id,
    teamIds: [stranger.teamId]
  })

  for (const refused of [placedInOrg, placedOnTeam]) {
    expect(refused.data).toBeNull()
    expect(refused.errors).toMatchObject([{extensions: {code: 'FORBIDDEN'}}])
  }
  expect((await readLogins(cookie)).secondLogin).toMatchObject({organizations: [], teams: []})
})

test('a place the viewer no longer belongs to is not listed on their login', async () => {
  const {userId, cookie, orgId, secondIntegrationDbId} = await signUpWithTwoLogins()
  const stranger = await signUp()
  await pg
    .insertInto('IntegrationAssignment')
    .values([
      {integrationId: secondIntegrationDbId, userId, service: 'linear', orgId},
      {integrationId: secondIntegrationDbId, userId, service: 'linear', orgId: stranger.orgId},
      {integrationId: secondIntegrationDbId, userId, service: 'linear', teamId: stranger.teamId}
    ])
    .execute()

  const {secondLogin} = await readLogins(cookie)

  expect(secondLogin).toMatchObject({organizations: [{id: orgId}], teams: []})
})

test('a login to a team’s own provider cannot be moved or made the default', async () => {
  const {userId, teamId, orgId, cookie} = await signUp()
  const teamProviderId = await saveTeamGitLabProvider(teamId)
  const {id: integrationDbId} = await pg
    .insertInto('Integration')
    .values({
      userId,
      providerId: teamProviderId,
      service: 'gitlab',
      providerUserId: 'gitlab-account',
      accountName: 'gitlab-account',
      accessToken: 'test-token'
    })
    .returning('id')
    .executeTakeFirstOrThrow()
  await pg
    .insertInto('IntegrationAssignment')
    .values({integrationId: integrationDbId, userId, service: 'gitlab', teamId})
    .execute()
  const {integrations} = await readViewer(cookie)
  const [teamLogin] = integrations
  expect(teamLogin).toMatchObject({service: 'gitlab', isDefault: false, teams: [{id: teamId}]})

  const madeDefault = await updateIntegration(cookie, {
    integrationId: teamLogin!.id,
    isDefault: true
  })
  const placed = await updateIntegration(cookie, {integrationId: teamLogin!.id, orgIds: [orgId]})

  for (const refused of [madeDefault, placed]) {
    expect(refused.data).toBeNull()
    expect(refused.errors).toMatchObject([{extensions: {code: 'CONFLICT'}}])
  }
  const [teamLoginAfter] = (await readViewer(cookie)).integrations
  expect(teamLoginAfter).toMatchObject({isDefault: false, organizations: [], teams: [{id: teamId}]})
})

test('the default cannot be limited to chosen places before another login takes the role', async () => {
  const {cookie, orgId} = await signUpWithTwoLogins()
  const {defaultLogin} = await readLogins(cookie)

  const res = await updateIntegration(cookie, {integrationId: defaultLogin.id, orgIds: [orgId]})

  expect(res.data).toBeNull()
  expect(res.errors).toMatchObject([{extensions: {code: 'CONFLICT'}}])
  expect((await readLogins(cookie)).defaultLogin).toMatchObject({
    isDefault: true,
    organizations: []
  })
})

test('an expired login cannot be moved until it is connected again', async () => {
  const {cookie, secondIntegrationDbId} = await signUpWithTwoLogins()
  const {secondLogin} = await readLogins(cookie)
  await expireIntegration(secondIntegrationDbId)

  const res = await updateIntegration(cookie, {integrationId: secondLogin.id, isDefault: true})

  expect(res.data).toBeNull()
  expect(res.errors).toMatchObject([{extensions: {code: 'CONFLICT'}}])
  expect((await readLogins(cookie)).defaultLogin.isDefault).toBe(true)
})

test('removing a login takes it off the viewer’s list and forgets its tokens', async () => {
  const {cookie, secondIntegrationDbId} = await signUpWithTwoLogins()
  const {defaultLogin, secondLogin} = await readLogins(cookie)

  const res = await removeIntegration(cookie, secondLogin.id)

  expect(res.errors).toBeUndefined()
  expect(res.data.removeIntegration.user.integrations).toEqual([{id: defaultLogin.id}])
  const {integrations} = await readViewer(cookie)
  expect(integrations.map(({accountName}) => accountName)).toEqual([DEFAULT_ACCOUNT])
  const removedLogin = await pg
    .selectFrom('Integration')
    .select(['isActive', 'accessToken', 'refreshToken'])
    .where('id', '=', secondIntegrationDbId)
    .executeTakeFirstOrThrow()
  expect(removedLogin).toEqual({isActive: false, accessToken: null, refreshToken: null})
})

test('a webhook cannot be turned on without a team', async () => {
  const {userId, teamId, cookie} = await signUp()
  const webhookProviderId = await saveTeamWebhookProvider(teamId)

  const res = await sendPublic({
    query: ADD_INTEGRATION,
    variables: {providerId: IntegrationProviderId.join(webhookProviderId)},
    cookie
  })

  expect(res.data).toBeNull()
  expect(res.errors).toMatchObject([{extensions: {code: 'BAD_USER_INPUT'}}])
  const savedLogins = await pg
    .selectFrom('Integration')
    .select('id')
    .where('userId', '=', userId)
    .execute()
  expect(savedLogins).toEqual([])
})

test('a webhook is turned on for the team the viewer connects it from', async () => {
  const {userId, teamId, cookie} = await signUp()
  const webhookProviderId = await saveTeamWebhookProvider(teamId)

  const res = await sendPublic({
    query: ADD_INTEGRATION,
    variables: {providerId: IntegrationProviderId.join(webhookProviderId), teamId},
    cookie
  })

  expect(res.errors).toBeUndefined()
  const assignments = await pg
    .selectFrom('IntegrationAssignment')
    .select(['teamId', 'orgId'])
    .where('userId', '=', userId)
    .execute()
  expect(assignments).toEqual([{teamId, orgId: null}])
})

test('a login cannot be added from a team the viewer is not on', async () => {
  const {cookie} = await signUp()
  const stranger = await signUp()
  const webhookProviderId = await saveTeamWebhookProvider(stranger.teamId)

  const res = await sendPublic({
    query: ADD_INTEGRATION,
    variables: {
      providerId: IntegrationProviderId.join(webhookProviderId),
      teamId: stranger.teamId
    },
    cookie
  })

  expect(res.data).toBeNull()
  expect(res.errors).toHaveLength(1)
  const strangerTeamAssignments = await pg
    .selectFrom('IntegrationAssignment')
    .select('id')
    .where('teamId', '=', stranger.teamId)
    .execute()
  expect(strangerTeamAssignments).toEqual([])
})

test('a personal access token with every scope cannot list, move or remove the viewer’s logins', async () => {
  const {cookie} = await signUp()
  const bearerToken = await createPatBearerToken(
    cookie,
    ['USERS_READ', 'USERS_WRITE', 'TEAMS_READ', 'TEAMS_WRITE', 'ORGS_READ', 'ORGS_WRITE'],
    {grantedOrgIds: null, grantedTeamIds: null, grantedPageIds: null}
  )

  const listed = await sendPublic({query: VIEWER_INTEGRATIONS, bearerToken})
  expect(listed.errors?.[0]?.message).toBe('This kind of access token cannot do this')

  const removed = await sendPublic({
    query: REMOVE_INTEGRATION,
    variables: {integrationId: 'integration:1'},
    bearerToken
  })
  expect(removed.errors?.[0]?.message).toBe('This kind of access token cannot do this')
})
