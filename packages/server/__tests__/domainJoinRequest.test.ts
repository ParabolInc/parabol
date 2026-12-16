import ms from 'ms'
import DomainJoinRequestId from 'parabol-client/shared/gqlIds/DomainJoinRequestId'
import TeamMemberId from 'parabol-client/shared/gqlIds/TeamMemberId'
import generateUID from '../generateUID'
import getKysely from '../postgres/getKysely'
import {
  createPatBearerToken,
  getOrgMembership,
  getTestDomain,
  getTestEmail,
  sendPublic,
  signUp,
  signUpWithEmail
} from './common'
import {
  ADD_TEAM,
  type Auth,
  askToJoinDomain,
  domainJoinRequestRowOf,
  expireDomainJoinRequest,
  insertDomainJoinRequest,
  LIMITED_TOKEN_ERROR,
  queryDomainJoinRequest,
  send,
  setUpDomainJoin
} from './notificationFixtures'

afterAll(async () => {
  await getKysely().destroy()
})

test('A request id with no request resolves to null', async () => {
  const {cookie} = await signUp()
  const {max} = await getKysely()
    .selectFrom('DomainJoinRequest')
    .select(({fn}) => fn.max('id').as('max'))
    .executeTakeFirstOrThrow()
  const requestId = DomainJoinRequestId.join((max ?? 0) + 1000)

  const joinRequestResponse = await queryDomainJoinRequest(requestId, {cookie})
  expect(joinRequestResponse).toEqual({data: {viewer: {domainJoinRequest: null}}})
})

test.each<{name: string; expiresAt: Date; resolves: boolean}>([
  {
    name: 'A request for the viewer domain still resolves',
    expiresAt: new Date(Date.now() + ms('30d')),
    resolves: true
  },
  {
    name: 'A request past its expiry resolves to null',
    expiresAt: new Date(Date.now() - ms('1m')),
    resolves: false
  }
])('$name', async ({expiresAt, resolves}) => {
  const domain = getTestDomain()
  const requester = await signUpWithEmail(getTestEmail(domain))
  const {cookie} = await signUpWithEmail(getTestEmail(domain))
  const {id} = await insertDomainJoinRequest(requester.userId, domain, expiresAt)
  const requestId = DomainJoinRequestId.join(id)

  const joinRequestResponse = await queryDomainJoinRequest(requestId, {cookie})
  expect(joinRequestResponse).toEqual({
    data: {viewer: {domainJoinRequest: resolves ? {id: requestId, domain} : null}}
  })
})

test('asking again after a request expires renews it and tells the lead once more', async () => {
  const {domain, lead, requester} = await setUpDomainJoin()
  const leadJoinRequestRows = () =>
    getKysely()
      .selectFrom('Notification')
      .select('domainJoinRequestId')
      .where('userId', '=', lead.userId)
      .where('type', '=', 'REQUEST_TO_JOIN_ORG')
      .where('requestCreatedBy', '=', requester.userId)
      .execute()

  expect(await askToJoinDomain(requester)).toBe(true)
  expect(await askToJoinDomain(requester)).toBe(true)
  expect(await leadJoinRequestRows()).toHaveLength(1)
  const {id: requestDbId} = await domainJoinRequestRowOf(requester.userId, domain)
  const requestId = DomainJoinRequestId.join(requestDbId)

  await expireDomainJoinRequest(requester.userId, domain)
  const expiredRequestResponse = await queryDomainJoinRequest(requestId, {cookie: lead.cookie})
  expect(expiredRequestResponse.data.viewer.domainJoinRequest).toBeNull()

  expect(await askToJoinDomain(requester)).toBe(true)
  const renewedRequest = await domainJoinRequestRowOf(requester.userId, domain)
  expect(renewedRequest.id).toBe(requestDbId)
  expect(renewedRequest.expiresAt!.getTime()).toBeGreaterThan(Date.now() + ms('29d'))
  expect(await leadJoinRequestRows()).toEqual([
    {domainJoinRequestId: requestDbId},
    {domainJoinRequestId: requestDbId}
  ])
  const renewedRequestResponse = await queryDomainJoinRequest(requestId, {cookie: lead.cookie})
  expect(renewedRequestResponse.data.viewer.domainJoinRequest).toEqual({id: requestId, domain})

  expect(await askToJoinDomain(requester)).toBe(true)
  expect(await leadJoinRequestRows()).toHaveLength(2)
})

const acceptRequestToJoinDomain = (requestId: string, teamId: string, auth: Auth) =>
  sendPublic({
    query: `
      mutation AcceptRequestToJoinDomain($requestId: ID!, $teamIds: [ID!]!) {
        acceptRequestToJoinDomain(requestId: $requestId, teamIds: $teamIds) {
          viewer {
            id
          }
          domainJoinRequest {
            id
            teams {
              id
              teamMembers {
                userId
              }
            }
          }
        }
      }
    `,
    variables: {requestId, teamIds: [teamId]},
    ...auth
  })

const answeredTeamIdsOf = (acceptResponse: Awaited<ReturnType<typeof acceptRequestToJoinDomain>>) =>
  (acceptResponse.data.acceptRequestToJoinDomain.domainJoinRequest.teams as {id: string}[])
    .map(({id}) => id)
    .sort()

test('The lead of an active team can approve a request, but the lead of an archived team cannot', async () => {
  const domain = getTestDomain()
  const lead = await signUpWithEmail(getTestEmail(domain))
  const requester = await signUpWithEmail(getTestEmail(domain))
  const {orgId, teamId} = lead
  const {userId} = requester
  const archivedTeamId = generateUID()
  const pg = getKysely()
  await pg
    .insertInto('OrganizationUser')
    .values({id: generateUID(), orgId, userId, removedAt: new Date()})
    .execute()
  await pg
    .insertInto('Team')
    .values({id: archivedTeamId, name: 'Archived team', orgId, isArchived: true})
    .execute()
  await pg
    .insertInto('TeamMember')
    .values({
      id: TeamMemberId.join(archivedTeamId, userId),
      teamId: archivedTeamId,
      userId,
      isLead: true
    })
    .execute()
  const {id: requestDbId} = await insertDomainJoinRequest(
    userId,
    domain,
    new Date(Date.now() + ms('30d'))
  )
  const requestId = DomainJoinRequestId.join(requestDbId)

  const requesterApproval = await acceptRequestToJoinDomain(requestId, archivedTeamId, {
    cookie: requester.cookie
  })
  expect(requesterApproval).toMatchObject({
    data: null,
    errors: [{message: 'Not a team leader', extensions: {code: 'FORBIDDEN'}}]
  })
  expect(await getOrgMembership(userId, orgId)).toEqual({
    isOnOrg: false,
    teamIds: [archivedTeamId]
  })

  const leadApproval = await acceptRequestToJoinDomain(requestId, teamId, {cookie: lead.cookie})
  expect(leadApproval).toMatchObject({
    data: {acceptRequestToJoinDomain: {viewer: {id: lead.userId}}}
  })
  expect(await getOrgMembership(userId, orgId)).toEqual({
    isOnOrg: true,
    teamIds: [archivedTeamId, teamId]
  })
})

test('accepting a request answers with the request, the requester now on the chosen team', async () => {
  const {domain, lead, requester} = await setUpDomainJoin()
  await askToJoinDomain(requester)
  const {id: requestDbId} = await domainJoinRequestRowOf(requester.userId, domain)
  const requestId = DomainJoinRequestId.join(requestDbId)

  const acceptResponse = await acceptRequestToJoinDomain(requestId, lead.teamId, {
    cookie: lead.cookie
  })

  expect(acceptResponse.errors).toBeUndefined()
  expect(acceptResponse.data.acceptRequestToJoinDomain.domainJoinRequest).toEqual({
    id: requestId,
    teams: [
      {
        id: lead.teamId,
        teamMembers: expect.arrayContaining([{userId: lead.userId}, {userId: requester.userId}])
      }
    ]
  })
})

test("a token limited to one team answers with only that team, and can't look the request up", async () => {
  const {domain, lead, requester} = await setUpDomainJoin()
  const {addTeam} = await send(
    ADD_TEAM,
    {newTeam: {name: `Team ${generateUID()}`, orgId: lead.orgId, isPublic: false}},
    {cookie: lead.cookie}
  )
  const ungrantedTeamId = addTeam.team.id as string
  await askToJoinDomain(requester)
  const {id: requestDbId} = await domainJoinRequestRowOf(requester.userId, domain)
  const requestId = DomainJoinRequestId.join(requestDbId)
  const oneTeamToken = await createPatBearerToken(
    lead.cookie,
    ['USERS_READ', 'ORGS_READ', 'ORGS_WRITE'],
    {grantedOrgIds: [], grantedTeamIds: [lead.teamId], grantedPageIds: null}
  )
  const oneTeamAuth = {bearerToken: oneTeamToken}

  expect(await queryDomainJoinRequest(requestId, oneTeamAuth)).toMatchObject({
    data: {viewer: {domainJoinRequest: null}},
    errors: [LIMITED_TOKEN_ERROR]
  })
  const oneTeamAnswer = await acceptRequestToJoinDomain(requestId, lead.teamId, oneTeamAuth)
  expect(oneTeamAnswer.errors).toBeUndefined()
  expect(answeredTeamIdsOf(oneTeamAnswer)).toEqual([lead.teamId])
  const sessionAnswer = await acceptRequestToJoinDomain(requestId, lead.teamId, {
    cookie: lead.cookie
  })
  expect(sessionAnswer.errors).toBeUndefined()
  expect(answeredTeamIdsOf(sessionAnswer)).toEqual([lead.teamId, ungrantedTeamId].sort())
})
