import IntegrationProviderId from 'parabol-client/shared/gqlIds/IntegrationProviderId'
import getKysely from '../postgres/getKysely'
import {
  createOrgAdmin,
  createPatBearerToken,
  getTestEmail,
  getUserTeams,
  sendPublic,
  signUp
} from './common'

afterAll(async () => {
  await getKysely().destroy()
})

const addGitLabProvider = async (teamId: string, cookie: string) => {
  const res = await sendPublic({
    query: `
      mutation AddIntegrationProvider($input: AddIntegrationProviderInput!) {
        addIntegrationProvider(input: $input) {
          provider {
            id
          }
        }
      }
    `,
    variables: {
      input: {
        teamId,
        service: 'gitlab',
        authStrategy: 'oauth2',
        scope: 'team',
        oAuth2ProviderMetadataInput: {
          serverBaseUrl: 'https://gitlab.example.com',
          clientId: 'original-client',
          clientSecret: 'original-secret'
        }
      }
    },
    cookie
  })
  return res.data.addIntegrationProvider.provider.id as string
}

const removeProvider = async (providerId: string, cookie: string) => {
  const res = await sendPublic({
    query: `
      mutation RemoveIntegrationProvider($providerId: ID!) {
        removeIntegrationProvider(providerId: $providerId) {
          __typename
        }
      }
    `,
    variables: {providerId},
    cookie
  })
  expect(res).toEqual({
    data: {removeIntegrationProvider: {__typename: 'RemoveIntegrationProviderPayload'}}
  })
}

const updatedSettings = {
  serverBaseUrl: 'https://gitlab-updated.example.com',
  clientId: 'updated-client',
  clientSecret: 'updated-secret'
}

const updateProvider = (
  providerId: string,
  credentials: {cookie: string} | {bearerToken: string},
  changes: {teamId?: string; oAuth2ProviderMetadataInput?: typeof updatedSettings} = {}
) =>
  sendPublic({
    query: `
      mutation UpdateIntegrationProvider($provider: UpdateIntegrationProviderInput!) {
        updateIntegrationProvider(provider: $provider) {
          provider {
            id
            ... on IntegrationProviderOAuth2 {
              clientId
              serverBaseUrl
            }
          }
        }
      }
    `,
    variables: {
      provider: {id: providerId, oAuth2ProviderMetadataInput: updatedSettings, ...changes}
    },
    ...credentials
  })

const selectProvider = (providerId: string) =>
  getKysely()
    .selectFrom('IntegrationProvider')
    .select(['clientId', 'clientSecret', 'serverBaseUrl', 'teamId', 'isActive'])
    .where('id', '=', IntegrationProviderId.split(providerId))
    .executeTakeFirstOrThrow()

test('Updating an active provider returns it with the new metadata', async () => {
  const {teamId, cookie} = await signUp()
  const providerId = await addGitLabProvider(teamId, cookie)

  const res = await updateProvider(providerId, {cookie})
  expect(res).toEqual({
    data: {
      updateIntegrationProvider: {
        provider: {
          id: providerId,
          clientId: 'updated-client',
          serverBaseUrl: 'https://gitlab-updated.example.com'
        }
      }
    }
  })
})

test('Updating a removed provider is refused and leaves it untouched', async () => {
  const {teamId, cookie} = await signUp()
  const providerId = await addGitLabProvider(teamId, cookie)
  await removeProvider(providerId, cookie)

  const res = await updateProvider(providerId, {cookie})
  expect(res).toEqual({
    data: null,
    errors: [
      expect.objectContaining({
        message: 'Invalid provider ID',
        extensions: expect.objectContaining({code: 'BAD_USER_INPUT'})
      })
    ]
  })
  expect(await selectProvider(providerId)).toEqual({
    clientId: 'original-client',
    clientSecret: 'original-secret',
    serverBaseUrl: 'https://gitlab.example.com',
    teamId,
    isActive: false
  })
})

test('Changing the server disconnects a connected user without asking them to reconnect', async () => {
  const {userId, teamId, cookie} = await signUp()
  const providerId = await addGitLabProvider(teamId, cookie)
  const {id: integrationId} = await getKysely()
    .insertInto('Integration')
    .values({
      userId,
      providerId: IntegrationProviderId.split(providerId),
      service: 'gitlab',
      accessToken: 'test-token'
    })
    .returning('id')
    .executeTakeFirstOrThrow()
  await getKysely()
    .insertInto('IntegrationAssignment')
    .values({integrationId, userId, service: 'gitlab', teamId})
    .execute()
  const loadGitLabService = async () => {
    const res = await sendPublic({
      query: `
        query Services($teamId: ID!) {
          viewer {
            teamMember(teamId: $teamId) {
              services {
                service
                isConnected
                expiredAt
              }
            }
          }
        }
      `,
      variables: {teamId},
      cookie
    })
    expect(res.errors).toBeUndefined()
    return res.data.viewer.teamMember.services.find(
      ({service}: {service: string}) => service === 'gitlab'
    )
  }
  expect(await loadGitLabService()).toMatchObject({isConnected: true, expiredAt: null})

  const res = await updateProvider(providerId, {cookie})

  expect(res.errors).toBeUndefined()
  expect(await loadGitLabService()).toMatchObject({isConnected: false, expiredAt: null})
})

test('A server that only contains a web address is refused and leaves the provider untouched', async () => {
  const {teamId, cookie} = await signUp()
  const providerId = await addGitLabProvider(teamId, cookie)
  const providerBefore = await selectProvider(providerId)

  const serverBaseUrl = 'ftp://example.com/https://gitlab.example.com'
  const oAuth2ProviderMetadataInput = {...updatedSettings, serverBaseUrl}
  const res = await updateProvider(providerId, {cookie}, {oAuth2ProviderMetadataInput})

  expect(res.errors).toEqual([
    expect.objectContaining({
      message: expect.stringMatching(/serverBaseUrl.*Not a valid URL$/),
      extensions: expect.objectContaining({code: 'BAD_USER_INPUT'})
    })
  ])
  expect(await selectProvider(providerId)).toEqual(providerBefore)
})

test('A team the user is not on is refused without a scope and leaves the provider untouched', async () => {
  const [{teamId, cookie}, outsider] = await Promise.all([signUp(), signUp()])
  const providerId = await addGitLabProvider(teamId, cookie)
  const providerBefore = await selectProvider(providerId)

  const res = await updateProvider(providerId, {cookie}, {teamId: outsider.teamId})

  expect(res).toEqual({
    data: null,
    errors: [
      expect.objectContaining({
        message: 'Must be on the team for the integration provider',
        extensions: expect.objectContaining({code: 'FORBIDDEN'})
      })
    ]
  })
  expect(await selectProvider(providerId)).toEqual(providerBefore)
})

test('A token limited to one team can update its provider but not move it to another team', async () => {
  const {userId, orgId, cookie} = await createOrgAdmin(getTestEmail())
  const [{id: teamId}] = await getUserTeams(userId)
  const addedTeam = await sendPublic({
    query: `
      mutation AddTeam($newTeam: NewTeamInput!) {
        addTeam(newTeam: $newTeam) {
          team {
            id
          }
        }
      }
    `,
    variables: {newTeam: {name: 'Second team', orgId, isPublic: false}},
    cookie
  })
  expect(addedTeam.errors).toBeUndefined()
  const secondTeamId = addedTeam.data.addTeam.team.id as string
  const providerId = await addGitLabProvider(teamId, cookie)
  const providerBefore = await selectProvider(providerId)
  const bearerToken = await createPatBearerToken(cookie, ['TEAMS_WRITE'], {
    grantedOrgIds: [],
    grantedTeamIds: [teamId],
    grantedPageIds: null
  })

  const moveResponse = await updateProvider(providerId, {bearerToken}, {teamId: secondTeamId})

  expect(moveResponse).toEqual({
    data: null,
    errors: [
      expect.objectContaining({
        message: 'PAT does not grant access to this team',
        extensions: expect.objectContaining({code: 'FORBIDDEN'})
      })
    ]
  })
  expect(await selectProvider(providerId)).toEqual(providerBefore)

  const updateResponse = await updateProvider(providerId, {bearerToken})

  expect(updateResponse.errors).toBeUndefined()
  expect(await selectProvider(providerId)).toMatchObject({...updatedSettings, teamId})
})
