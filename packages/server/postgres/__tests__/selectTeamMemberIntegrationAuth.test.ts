import generateUID from '../../generateUID'
import getKysely from '../getKysely'
import {selectTeamMemberIntegrationAuth} from '../select'

const pg = getKysely()
const orgId = `selectAuthOrg|${generateUID()}`
const otherOrgId = `selectAuthOrg|${generateUID()}`
const teamId = `selectAuthTeam|${generateUID()}`
const siblingTeamId = `selectAuthTeam|${generateUID()}`
const otherOrgTeamId = `selectAuthTeam|${generateUID()}`
const userId = `selectAuthUser|${generateUID()}`
const teammateId = `selectAuthUser|${generateUID()}`
const ownedProviderIds: number[] = []
// no real global provider uses this pair, so the row saved here is only this suite's
const service = 'gmeet'
let globalProviderId: number

type Place = {orgId: string} | {teamId: string}

interface LoginOptions {
  providerId?: number
  ownerId?: string
  isDefault?: boolean
  isActive?: boolean
  expiredAt?: Date
  meta?: object
  places?: Place[]
}

const saveLogin = async (providerUserId: string, options: LoginOptions = {}) => {
  const {providerId = globalProviderId, ownerId = userId, places = [], meta} = options
  const {isDefault = false, isActive = true, expiredAt = null} = options
  const {id: integrationId} = await pg
    .insertInto('Integration')
    .values({
      userId: ownerId,
      providerId,
      service,
      providerUserId,
      isDefault,
      isActive,
      expiredAt,
      accessToken: `token-${providerUserId}`,
      ...(meta && {meta: JSON.stringify(meta)})
    })
    .returning('id')
    .executeTakeFirstOrThrow()
  if (places.length > 0) {
    await pg
      .insertInto('IntegrationAssignment')
      .values(places.map((place) => ({integrationId, userId: ownerId, service, ...place})))
      .execute()
  }
  return integrationId
}

const saveOwnedProvider = async (
  owner: {scope: 'org'; orgId: string} | {scope: 'team'; teamId: string}
) => {
  const {id: providerId} = await pg
    .insertInto('IntegrationProvider')
    .values({
      ...owner,
      service,
      authStrategy: 'oauth2',
      clientId: 'client',
      clientSecret: 'secret',
      serverBaseUrl: 'https://meet.example.com'
    })
    .returning('id')
    .executeTakeFirstOrThrow()
  ownedProviderIds.push(providerId)
  return providerId
}

const readLoginUsedOn = async (usedOnTeamId: string) => {
  const logins = await selectTeamMemberIntegrationAuth([usedOnTeamId], [userId])
    .where('service', '=', service)
    .execute()
  expect(logins.length).toBeLessThanOrEqual(1)
  return logins[0] ?? null
}

const readLoginIdUsedOn = async (usedOnTeamId: string) =>
  (await readLoginUsedOn(usedOnTeamId))?.id ?? null

beforeAll(async () => {
  await pg
    .insertInto('User')
    .values(
      [userId, teammateId].map((id) => ({
        id,
        email: `${id}@example.com`,
        picture: 'https://example.com/pic.png',
        preferredName: 'Login Tester'
      }))
    )
    .execute()
  await pg
    .insertInto('Organization')
    .values([
      {id: orgId, name: 'Select Auth Org'},
      {id: otherOrgId, name: 'Other Select Auth Org'}
    ])
    .execute()
  await pg
    .insertInto('Team')
    .values([
      {id: teamId, name: 'Select Auth Team', orgId},
      {id: siblingTeamId, name: 'Sibling Select Auth Team', orgId},
      {id: otherOrgTeamId, name: 'Other Org Select Auth Team', orgId: otherOrgId}
    ])
    .execute()
  const globalProvider = await pg
    .insertInto('IntegrationProvider')
    .values({
      service,
      authStrategy: 'pat',
      scope: 'global',
      serverBaseUrl: 'https://meet.example.com'
    })
    .onConflict((oc) =>
      oc.columns(['orgId', 'teamId', 'service', 'authStrategy']).doUpdateSet({isActive: true})
    )
    .returning('id')
    .executeTakeFirstOrThrow()
  globalProviderId = globalProvider.id
})

afterEach(async () => {
  await pg.deleteFrom('Integration').where('userId', 'in', [userId, teammateId]).execute()
  if (ownedProviderIds.length > 0) {
    await pg
      .deleteFrom('IntegrationProvider')
      .where('id', 'in', ownedProviderIds.splice(0))
      .execute()
  }
})

afterAll(async () => {
  await pg.deleteFrom('IntegrationProvider').where('id', '=', globalProviderId).execute()
  await pg.deleteFrom('Team').where('orgId', 'in', [orgId, otherOrgId]).execute()
  await pg.deleteFrom('Organization').where('id', 'in', [orgId, otherOrgId]).execute()
  await pg.deleteFrom('User').where('id', 'in', [userId, teammateId]).execute()
  await pg.destroy()
})

test('the default login is used on every team, in every organization', async () => {
  const defaultIntegrationId = await saveLogin('defaultAccount', {isDefault: true})

  for (const usedOnTeamId of [teamId, siblingTeamId, otherOrgTeamId]) {
    expect(await readLoginUsedOn(usedOnTeamId)).toMatchObject({
      id: defaultIntegrationId,
      teamId: usedOnTeamId,
      userId,
      accessToken: 'token-defaultAccount'
    })
  }
})

test('a login assigned to an organization beats the default on that organization’s teams only', async () => {
  const defaultIntegrationId = await saveLogin('defaultAccount', {isDefault: true})
  const orgIntegrationId = await saveLogin('orgAccount', {places: [{orgId}]})

  expect(await readLoginIdUsedOn(teamId)).toBe(orgIntegrationId)
  expect(await readLoginIdUsedOn(siblingTeamId)).toBe(orgIntegrationId)
  expect(await readLoginIdUsedOn(otherOrgTeamId)).toBe(defaultIntegrationId)
})

test('a login assigned to a team beats the one assigned to its organization', async () => {
  await saveLogin('defaultAccount', {isDefault: true})
  const orgIntegrationId = await saveLogin('orgAccount', {places: [{orgId}]})
  const teamIntegrationId = await saveLogin('teamAccount', {places: [{teamId}]})

  expect(await readLoginIdUsedOn(teamId)).toBe(teamIntegrationId)
  expect(await readLoginIdUsedOn(siblingTeamId)).toBe(orgIntegrationId)
})

test('a login that is neither the default nor assigned to the team or its organization is not used', async () => {
  await saveLogin('unusedAccount')
  await saveLogin('otherOrgAccount', {places: [{orgId: otherOrgId}, {teamId: siblingTeamId}]})

  expect(await readLoginUsedOn(teamId)).toBeNull()
})

test('a login to another organization’s provider is not used, even as the default or when assigned', async () => {
  const otherOrgProviderId = await saveOwnedProvider({scope: 'org', orgId: otherOrgId})
  const otherOrgIntegrationId = await saveLogin('otherOrgAccount', {
    providerId: otherOrgProviderId,
    isDefault: true,
    places: [{teamId}]
  })

  expect(await readLoginUsedOn(teamId)).toBeNull()
  expect(await readLoginIdUsedOn(otherOrgTeamId)).toBe(otherOrgIntegrationId)
})

test('a login to another team’s provider is not used, even as the default or when assigned', async () => {
  const siblingTeamProviderId = await saveOwnedProvider({scope: 'team', teamId: siblingTeamId})
  const siblingTeamIntegrationId = await saveLogin('siblingTeamAccount', {
    providerId: siblingTeamProviderId,
    isDefault: true,
    places: [{orgId}]
  })

  expect(await readLoginUsedOn(teamId)).toBeNull()
  expect(await readLoginIdUsedOn(siblingTeamId)).toBe(siblingTeamIntegrationId)
})

test('an expired login keeps its team, so the team does not fall back to the default', async () => {
  const defaultIntegrationId = await saveLogin('defaultAccount', {isDefault: true})
  const expiredAt = new Date()
  const expiredIntegrationId = await saveLogin('expiredAccount', {
    isActive: false,
    expiredAt,
    places: [{teamId}]
  })

  expect(await readLoginUsedOn(teamId)).toMatchObject({
    id: expiredIntegrationId,
    isActive: false,
    expiredAt
  })
  const workingLogins = await selectTeamMemberIntegrationAuth([teamId], [userId])
    .where('service', '=', service)
    .where('isActive', '=', true)
    .execute()
  expect(workingLogins).toEqual([])
  expect(await readLoginIdUsedOn(siblingTeamId)).toBe(defaultIntegrationId)
})

test('a login that was removed or signed out gives its team back to the default', async () => {
  const defaultIntegrationId = await saveLogin('defaultAccount', {isDefault: true})
  await saveLogin('signedOutAccount', {isActive: false, places: [{teamId}]})

  expect(await readLoginIdUsedOn(teamId)).toBe(defaultIntegrationId)
})

test('a working default is used rather than an expired login that was the default before it', async () => {
  await saveLogin('expiredAccount', {isDefault: true, isActive: false, expiredAt: new Date()})
  const defaultIntegrationId = await saveLogin('defaultAccount', {isDefault: true})

  expect(await readLoginIdUsedOn(teamId)).toBe(defaultIntegrationId)
})

test('meta is the team’s repo choice when it has one, else the login’s own', async () => {
  const loginMeta = {cloudIds: ['site']}
  const teamRepoAccess = {repoAccess: 'selected', repos: [{id: 'repo1', name: 'Repo 1'}]}
  const integrationId = await saveLogin('defaultAccount', {isDefault: true, meta: loginMeta})
  await pg
    .insertInto('IntegrationRepoAccess')
    .values({integrationId, teamId, meta: JSON.stringify(teamRepoAccess)})
    .execute()

  expect((await readLoginUsedOn(teamId))?.meta).toEqual(teamRepoAccess)
  expect((await readLoginUsedOn(siblingTeamId))?.meta).toEqual(loginMeta)
})

test('meta is null for a login with nothing saved and no repo choice on the team', async () => {
  await saveLogin('defaultAccount', {isDefault: true})

  expect(await readLoginUsedOn(teamId)).toMatchObject({meta: null})
})

test('several users and teams are resolved together without mixing their logins', async () => {
  const defaultIntegrationId = await saveLogin('defaultAccount', {isDefault: true})
  const teamIntegrationId = await saveLogin('teamAccount', {places: [{teamId: otherOrgTeamId}]})
  const teammateIntegrationId = await saveLogin('teammateAccount', {
    ownerId: teammateId,
    places: [{teamId}]
  })

  const logins = await selectTeamMemberIntegrationAuth(
    [teamId, otherOrgTeamId],
    [userId, teammateId]
  )
    .where('service', '=', service)
    .execute()

  const loginIdsByUserAndTeam = Object.fromEntries(
    logins.map((login) => [`${login.userId}:${login.teamId}`, login.id])
  )
  expect(loginIdsByUserAndTeam).toEqual({
    [`${userId}:${teamId}`]: defaultIntegrationId,
    [`${userId}:${otherOrgTeamId}`]: teamIntegrationId,
    [`${teammateId}:${teamId}`]: teammateIntegrationId
  })
})
