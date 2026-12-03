import ms from 'ms'
import DomainJoinRequestId from 'parabol-client/shared/gqlIds/DomainJoinRequestId'
import getKysely from '../postgres/getKysely'
import {getTestDomain, getTestEmail, sendPublic, signUp, signUpWithEmail} from './common'
import {
  askToJoinDomain,
  domainJoinRequestRowOf,
  expireDomainJoinRequest,
  setUpDomainJoin
} from './notificationFixtures'

afterAll(async () => {
  await getKysely().destroy()
})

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

  const joinRequestResponse = await queryDomainJoinRequest(requestId, cookie)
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
  const {id} = await getKysely()
    .insertInto('DomainJoinRequest')
    .values({createdBy: requester.userId, domain, expiresAt})
    .returning('id')
    .executeTakeFirstOrThrow()
  const requestId = DomainJoinRequestId.join(id)

  const joinRequestResponse = await queryDomainJoinRequest(requestId, cookie)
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
  const expiredRequestResponse = await queryDomainJoinRequest(requestId, lead.cookie)
  expect(expiredRequestResponse.data.viewer.domainJoinRequest).toBeNull()

  expect(await askToJoinDomain(requester)).toBe(true)
  const renewedRequest = await domainJoinRequestRowOf(requester.userId, domain)
  expect(renewedRequest.id).toBe(requestDbId)
  expect(renewedRequest.expiresAt!.getTime()).toBeGreaterThan(Date.now() + ms('29d'))
  expect(await leadJoinRequestRows()).toEqual([
    {domainJoinRequestId: requestDbId},
    {domainJoinRequestId: requestDbId}
  ])
  const renewedRequestResponse = await queryDomainJoinRequest(requestId, lead.cookie)
  expect(renewedRequestResponse.data.viewer.domainJoinRequest).toEqual({id: requestId, domain})

  expect(await askToJoinDomain(requester)).toBe(true)
  expect(await leadJoinRequestRows()).toHaveLength(2)
})
