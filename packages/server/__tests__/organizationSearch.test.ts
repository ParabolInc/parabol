import generateUID from '../generateUID'
import getKysely from '../postgres/getKysely'
import {
  cleanUpSupportSeeds,
  insertSupportOrg,
  insertSupportUser
} from '../support/__tests__/supportSeed'
import {createPatBearerToken, getTestDomain, sendPublic, signUp} from './common'
import {allGrants, impersonationCookie, superUserCookie} from './supportTestHelpers'

const pg = getKysely()
const samlIds: string[] = []
const exactIdOrgIds: string[] = []
let staffCookie: string

const ORG_SEARCH = `query OrganizationSearch($query: String!, $first: PositiveInt!, $teamIds: [ID!], $startAt: DateTime, $endAt: DateTime, $dateField: SearchDateTypeEnum, $alpha: Float, $after: String) { viewer { search(query: $query, first: $first, type: organization, teamIds: $teamIds, startAt: $startAt, endAt: $endAt, dateField: $dateField, alpha: $alpha, after: $after) { pageInfo { hasNextPage } edges { snippets score { keywordRank } node { ... on Organization { id name activeDomain approvedDomains tier billingLeaders { user { id } } } } } } } }`

type OrganizationEdge = {node: {id: string}}
type Customer = Awaited<ReturnType<typeof signUp>>
type Credential = {cookie: string} | {bearerToken: string}

const searchOrgs = (query: string, variables: Record<string, unknown> = {}) =>
  sendPublic({query: ORG_SEARCH, variables: {query, first: 8, ...variables}, cookie: staffCookie})

const search = async (query: string) => {
  const res = await searchOrgs(query)
  expect(res.errors).toBeUndefined()
  return res.data.viewer.search.edges.map(({node}: OrganizationEdge) => node.id) as string[]
}

const insertOrgsByDomain = async (uid: string) => {
  const [activeDomainOrgId, approvedDomainOrgId, ssoDomainOrgId, addedByUserId] = await Promise.all(
    [
      insertSupportOrg([], `Active domain ${uid}`),
      insertSupportOrg([], `Approved domain ${uid}`),
      insertSupportOrg([], `SSO domain ${uid}`),
      insertSupportUser('DomainApprover')
    ]
  )
  const samlId = `supportSaml|${uid}`
  samlIds.push(samlId)
  await pg
    .updateTable('Organization')
    .set({activeDomain: `a-${uid}.example.com`})
    .where('id', '=', activeDomainOrgId)
    .execute()
  await pg
    .insertInto('OrganizationApprovedDomain')
    .values({orgId: approvedDomainOrgId, domain: `b-${uid}.example.com`, addedByUserId})
    .execute()
  await pg.insertInto('SAML').values({id: samlId, orgId: ssoDomainOrgId}).execute()
  await pg
    .insertInto('SAMLDomain')
    .values({domain: `c-${uid}.example.com`, samlId})
    .execute()
  return {activeDomainOrgId, approvedDomainOrgId, ssoDomainOrgId}
}

beforeAll(async () => {
  staffCookie = superUserCookie(await signUp())
})

afterAll(async () => {
  if (samlIds.length) await pg.deleteFrom('SAML').where('id', 'in', samlIds).execute()
  if (exactIdOrgIds.length) {
    await pg.deleteFrom('Organization').where('id', 'in', exactIdOrgIds).execute()
  }
  await cleanUpSupportSeeds()
  await pg.destroy()
})

test('a superuser finds an org by name, domain or id, and each result carries all three', async () => {
  const customer = await signUp()
  const uid = generateUID().toLowerCase()
  const activeDomain = getTestDomain()
  await pg
    .updateTable('Organization')
    .set({name: `Northwind ${uid}`, activeDomain})
    .where('id', '=', customer.orgId)
    .execute()
  for (const query of [`northwind ${uid}`, activeDomain, customer.orgId]) {
    const res = await searchOrgs(query)
    expect(res.errors).toBeUndefined()
    expect(res.data.viewer.search.edges.map(({node}: OrganizationEdge) => node)).toEqual([
      expect.objectContaining({
        id: customer.orgId,
        name: `Northwind ${uid}`,
        activeDomain,
        tier: 'starter',
        billingLeaders: [{user: {id: customer.userId}}]
      })
    ])
  }
})

test('a name matches by the start of its words, in any case, and not from the middle of a word', async () => {
  const uid = generateUID().toLowerCase()
  const orgId = await insertSupportOrg([], `Acme ${uid} Corp`)
  for (const query of [`acm ${uid}`, `ACME ${uid.toUpperCase()}`, `corp ${uid}`]) {
    expect(await search(query)).toEqual([orgId])
  }
  expect(await search(`cme ${uid}`)).toEqual([])
  const res = await searchOrgs(`acme ${uid}`)
  expect(res.data.viewer.search.pageInfo).toEqual({hasNextPage: false})
  expect(res.data.viewer.search.edges).toEqual([
    {snippets: [], score: {keywordRank: 1}, node: expect.objectContaining({id: orgId})}
  ])
})

test('every word must match, and names that tie on the words come in name order', async () => {
  const uid = generateUID().toLowerCase()
  const betaOrgId = await insertSupportOrg([], `${uid} beta`)
  const alphaOrgId = await insertSupportOrg([], `${uid} Alpha`)
  expect(await search(`${uid} alp`)).toEqual([alphaOrgId])
  expect(await search(uid)).toEqual([alphaOrgId, betaOrgId])
})

test('an exact id comes before names that hold it', async () => {
  const orgId = await insertSupportOrg([], 'Support Org')
  const fanClubOrgId = await insertSupportOrg([], `${orgId} fan club`)
  expect(await search(orgId)).toEqual([orgId, fanClubOrgId])
})

test('an exact id, active domain, approved domain or SSO domain finds its org', async () => {
  const uid = generateUID().toLowerCase()
  const {activeDomainOrgId, approvedDomainOrgId, ssoDomainOrgId} = await insertOrgsByDomain(uid)
  expect(await search(activeDomainOrgId)).toEqual([activeDomainOrgId])
  expect(await search(`a-${uid}.example.com`.toUpperCase())).toEqual([activeDomainOrgId])
  expect(await search(`b-${uid}.example.com`)).toEqual([approvedDomainOrgId])
  expect(await search(`c-${uid}.example.com`)).toEqual([ssoDomainOrgId])
})

test('a removed approved domain no longer finds its org, and a domain matches only from its start', async () => {
  const uid = generateUID().toLowerCase()
  const {activeDomainOrgId, approvedDomainOrgId} = await insertOrgsByDomain(uid)
  await pg
    .updateTable('OrganizationApprovedDomain')
    .set({removedAt: new Date()})
    .where('orgId', '=', approvedDomainOrgId)
    .execute()
  expect(await search(`b-${uid}.example.com`)).toEqual([])
  expect(await search(`a-${uid}.example`)).toEqual([activeDomainOrgId])
  expect(await search(`${uid}.example.com`)).toEqual([])
})

test('the start of an active, approved or SSO domain finds its org, in any case, and names the domain that matched', async () => {
  const uid = generateUID().toLowerCase()
  const {activeDomainOrgId, approvedDomainOrgId, ssoDomainOrgId} = await insertOrgsByDomain(uid)
  const cases: [string, string, string][] = [
    [`A-${uid}.EX`, activeDomainOrgId, `a-${uid}.example.com`],
    [`B-${uid}`, approvedDomainOrgId, `b-${uid}.example.com`],
    [`c-${uid}.example.c`, ssoDomainOrgId, `c-${uid}.example.com`]
  ]
  for (const [query, orgId, matchedDomain] of cases) {
    const res = await searchOrgs(query)
    expect(res.errors).toBeUndefined()
    expect(res.data.viewer.search.edges).toEqual([
      {
        snippets: [matchedDomain],
        score: {keywordRank: 1},
        node: expect.objectContaining({id: orgId})
      }
    ])
  }
})

test('an exact id comes first, then an exact domain, then a domain that starts with the query, then names', async () => {
  const uid = generateUID().toLowerCase()
  const query = `acme-${uid}`
  const exactIdOrgId = query
  await pg.insertInto('Organization').values({id: exactIdOrgId, name: 'Zulu'}).execute()
  exactIdOrgIds.push(exactIdOrgId)
  const [exactDomainOrgId, domainPrefixOrgId, nameOrgId] = await Promise.all([
    insertSupportOrg([], 'Yankee'),
    insertSupportOrg([], 'Alpha'),
    insertSupportOrg([], `${query} fan club`)
  ])
  await pg
    .updateTable('Organization')
    .set({activeDomain: query})
    .where('id', '=', exactDomainOrgId)
    .execute()
  await pg
    .updateTable('Organization')
    .set({activeDomain: `${query}.com`})
    .where('id', '=', domainPrefixOrgId)
    .execute()
  const res = await searchOrgs(query)
  expect(res.errors).toBeUndefined()
  expect(
    res.data.viewer.search.edges.map(
      ({snippets, node}: OrganizationEdge & {snippets: string[]}) => [node.id, snippets]
    )
  ).toEqual([
    [exactIdOrgId, []],
    [exactDomainOrgId, [query]],
    [domainPrefixOrgId, [`${query}.com`]],
    [nameOrgId, []]
  ])
})

test('an org that matches by two domains names the shorter, then the first in name order', async () => {
  const uid = generateUID().toLowerCase()
  const {approvedDomainOrgId} = await insertOrgsByDomain(uid)
  const snippetsAfterSettingActiveDomain = async (activeDomain: string) => {
    await pg
      .updateTable('Organization')
      .set({activeDomain})
      .where('id', '=', approvedDomainOrgId)
      .execute()
    const res = await searchOrgs(`b-${uid}`)
    expect(res.errors).toBeUndefined()
    return res.data.viewer.search.edges.map(({snippets}: {snippets: string[]}) => snippets)
  }
  expect(await snippetsAfterSettingActiveDomain(`b-${uid}.example.co`)).toEqual([
    [`b-${uid}.example.co`]
  ])
  expect(await snippetsAfterSettingActiveDomain(`b-${uid}.example.net`)).toEqual([
    [`b-${uid}.example.com`]
  ])
})

test('a name or id match carries no snippet', async () => {
  const uid = generateUID().toLowerCase()
  const {activeDomainOrgId} = await insertOrgsByDomain(uid)
  for (const query of [activeDomainOrgId, `active domain ${uid}`]) {
    const res = await searchOrgs(query)
    expect(res.errors).toBeUndefined()
    expect(res.data.viewer.search.edges).toEqual([
      {
        snippets: [],
        score: {keywordRank: 1},
        node: expect.objectContaining({id: activeDomainOrgId})
      }
    ])
  }
})

test('% _ and \\ in a domain query are text', async () => {
  const uid = generateUID().toLowerCase()
  const orgId = await insertSupportOrg([], 'Escape check')
  await pg
    .updateTable('Organization')
    .set({activeDomain: `acme-${uid}.com`})
    .where('id', '=', orgId)
    .execute()
  for (const query of ['acme%', 'a_me', `acme\\-${uid}`, `%${uid}`]) {
    expect(await search(query)).not.toContain(orgId)
  }
  expect(await search(`acme-${uid}`)).toEqual([orgId])
})

test('% and _ are text, so they match no letters', async () => {
  const uid = generateUID().toLowerCase()
  await insertSupportOrg([], `${uid} alpha`)
  for (const query of ['%', '_', `${uid} %pha`, `${uid} _lpha`]) {
    expect(await search(query)).toEqual([])
  }
})

test('results stop at first, and say there are more', async () => {
  const uid = generateUID().toLowerCase()
  await Promise.all([1, 2, 3, 4, 5].map((orgNumber) => insertSupportOrg([], `${uid} ${orgNumber}`)))
  const res = await searchOrgs(uid, {first: 3})
  expect(res.data.viewer.search.edges).toHaveLength(3)
  expect(res.data.viewer.search.pageInfo.hasNextPage).toBe(true)
})

test.each(['', '   ', '\u0000'])('a search of %j gives no organizations', async (query) => {
  expect(await search(query)).toEqual([])
})

test.each<[string, Record<string, unknown>]>([
  ['teamIds', {teamIds: []}],
  ['startAt', {startAt: '2026-01-01T00:00:00.000Z'}],
  ['endAt', {endAt: '2026-01-01T00:00:00.000Z'}],
  ['dateField', {dateField: 'createdAt'}],
  ['alpha', {alpha: 0}],
  ['after', {after: 'eyJjb2RlcyI6W119'}]
])('an organization search refuses %s', async (_name, variables) => {
  const res = await searchOrgs('acme', variables)
  expect(res.errors?.[0]).toMatchObject({
    message: 'An organization search takes only query and first',
    extensions: {code: 'BAD_USER_INPUT'}
  })
})

const patCredential =
  (scopes: string[]) =>
  async (customer: Customer): Promise<Credential> => ({
    bearerToken: await createPatBearerToken(customer.cookie, scopes, allGrants)
  })

test.each<[string, (customer: Customer) => Credential | Promise<Credential>, string]>([
  ['a customer', (customer) => ({cookie: customer.cookie}), 'Not Parabol Admin'],
  [
    'an impersonation session',
    async (customer) => ({cookie: impersonationCookie(customer, (await signUp()).userId)}),
    'Not Parabol Admin'
  ],
  [
    'a personal access token with orgs:read',
    patCredential(['USERS_READ', 'ORGS_READ']),
    'This kind of access token cannot do this'
  ],
  [
    'a personal access token without orgs:read',
    patCredential(['USERS_READ']),
    'This kind of access token cannot do this'
  ]
])('%s cannot search organizations', async (_name, getCredential, message) => {
  const customer = await signUp()
  const res = await sendPublic({
    query: ORG_SEARCH,
    variables: {query: customer.orgId, first: 8},
    ...(await getCredential(customer))
  })
  expect(res.data?.viewer ?? null).toBeNull()
  expect(res.errors?.[0]).toMatchObject({message, extensions: {code: 'FORBIDDEN'}})
})

test.each([
  [
    'a page search before',
    'pages: search(query: "", first: 1, type: page) { edges { snippets } } orgs: search(query: $query, first: 8, type: organization) { edges { node { ... on Organization { id name picture } } } }'
  ],
  [
    'a page search after',
    'orgs: search(query: $query, first: 8, type: organization) { edges { node { ... on Organization { id name picture } } } } pages: search(query: "", first: 1, type: page) { edges { snippets } }'
  ]
])('a customer gets no organization with %s it in one request', async (_name, selections) => {
  const customer = await signUp()
  const res = await sendPublic({
    query: `query OrganizationSearchAlias($query: String!) { viewer { ${selections} } }`,
    variables: {query: customer.orgId},
    cookie: customer.cookie
  })
  expect(res.data?.viewer ?? null).toBeNull()
  expect(res.errors).toEqual([
    expect.objectContaining({message: 'Not Parabol Admin', extensions: {code: 'FORBIDDEN'}})
  ])
  expect(JSON.stringify(res)).not.toContain(customer.orgId)
})
