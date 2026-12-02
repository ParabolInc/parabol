import DomainJoinRequestId from 'parabol-client/shared/gqlIds/DomainJoinRequestId'
import TeamMemberId from 'parabol-client/shared/gqlIds/TeamMemberId'
import generateUID from '../generateUID'
import getKysely from '../postgres/getKysely'
import {
  getOrgMembership,
  getTestDomain,
  getTestEmail,
  sendPublic,
  signUp,
  signUpWithEmail
} from './common'

afterAll(async () => {
  await getKysely().destroy()
})

const addDomainJoinRequest = async (createdBy: string, domain: string) => {
  const {id} = await getKysely()
    .insertInto('DomainJoinRequest')
    .values({
      createdBy,
      domain,
      expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30)
    })
    .returning('id')
    .executeTakeFirstOrThrow()
  return DomainJoinRequestId.join(id)
}

const queryDomainJoinRequest = (requestId: string, cookie: string) =>
  sendPublic({
    query: `
      query DomainJoinRequest($requestId: ID!) {
        viewer {
          domainJoinRequest(requestId: $requestId) {
            id
            domain
          }
        }
      }
    `,
    variables: {requestId},
    cookie
  })

test('A request id with no request resolves to null', async () => {
  const {cookie} = await signUp()
  const {max} = await getKysely()
    .selectFrom('DomainJoinRequest')
    .select(({fn}) => fn.max('id').as('max'))
    .executeTakeFirstOrThrow()
  const requestId = DomainJoinRequestId.join((max ?? 0) + 1000)

  const res = await queryDomainJoinRequest(requestId, cookie)
  expect(res).toEqual({data: {viewer: {domainJoinRequest: null}}})
})

test('A request for the viewer domain still resolves', async () => {
  const domain = getTestDomain()
  const requester = await signUpWithEmail(getTestEmail(domain))
  const {cookie} = await signUpWithEmail(getTestEmail(domain))
  const requestId = await addDomainJoinRequest(requester.userId, domain)

  const res = await queryDomainJoinRequest(requestId, cookie)
  expect(res).toEqual({data: {viewer: {domainJoinRequest: {id: requestId, domain}}}})
})

const acceptRequestToJoinDomain = (requestId: string, teamId: string, cookie: string) =>
  sendPublic({
    query: `
      mutation AcceptRequestToJoinDomain($requestId: ID!, $teamIds: [ID!]!) {
        acceptRequestToJoinDomain(requestId: $requestId, teamIds: $teamIds) {
          viewer {
            id
          }
        }
      }
    `,
    variables: {requestId, teamIds: [teamId]},
    cookie
  })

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
  const requestId = await addDomainJoinRequest(userId, domain)

  const requesterApproval = await acceptRequestToJoinDomain(
    requestId,
    archivedTeamId,
    requester.cookie
  )
  expect(requesterApproval).toMatchObject({
    data: null,
    errors: [{message: 'Not a team leader', extensions: {code: 'FORBIDDEN'}}]
  })
  expect(await getOrgMembership(userId, orgId)).toEqual({
    isOnOrg: false,
    teamIds: [archivedTeamId]
  })

  const leadApproval = await acceptRequestToJoinDomain(requestId, teamId, lead.cookie)
  expect(leadApproval).toMatchObject({
    data: {acceptRequestToJoinDomain: {viewer: {id: lead.userId}}}
  })
  expect(await getOrgMembership(userId, orgId)).toEqual({
    isOnOrg: true,
    teamIds: [archivedTeamId, teamId]
  })
})
