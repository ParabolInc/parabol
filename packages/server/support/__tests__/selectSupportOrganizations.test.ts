import {sql} from 'kysely'
import generateUID from '../../generateUID'
import getKysely from '../../postgres/getKysely'
import selectSupportOrganizations from '../selectSupportOrganizations'
import explainQuery, {flattenPlan, type PlanNode} from './explainQuery'
import {cleanUpSupportSeeds, insertSupportOrg, insertSupportUser} from './supportSeed'

const pg = getKysely()
const samlIds: string[] = []

const search = async (term: string, first = 8) =>
  (await selectSupportOrganizations({search: term, first}).execute()).map(({id}) => id)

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

afterAll(async () => {
  if (samlIds.length) await pg.deleteFrom('SAML').where('id', 'in', samlIds).execute()
  await cleanUpSupportSeeds()
  await pg.destroy()
})

test('a name matches anywhere in it, in any case, with names that start with the search first', async () => {
  const uid = generateUID().toLowerCase()
  const nameContainsUidOrgId = await insertSupportOrg([], `Big ${uid} Co`)
  const nameStartsWithUidOrgId = await insertSupportOrg([], `${uid} Acme`)
  expect(await search(uid.toUpperCase())).toEqual([nameStartsWithUidOrgId, nameContainsUidOrgId])
})

test('an exact id, active domain, approved domain or SSO domain finds its org', async () => {
  const uid = generateUID().toLowerCase()
  const {activeDomainOrgId, approvedDomainOrgId, ssoDomainOrgId} = await insertOrgsByDomain(uid)
  expect(await search(activeDomainOrgId)).toEqual([activeDomainOrgId])
  expect(await search(`a-${uid}.example.com`.toUpperCase())).toEqual([activeDomainOrgId])
  expect(await search(`b-${uid}.example.com`)).toEqual([approvedDomainOrgId])
  expect(await search(`c-${uid}.example.com`)).toEqual([ssoDomainOrgId])
})

test('a removed approved domain no longer finds its org, and a domain never matches by part', async () => {
  const uid = generateUID().toLowerCase()
  const {approvedDomainOrgId} = await insertOrgsByDomain(uid)
  await pg
    .updateTable('OrganizationApprovedDomain')
    .set({removedAt: new Date()})
    .where('orgId', '=', approvedDomainOrgId)
    .execute()
  expect(await search(`b-${uid}.example.com`)).toEqual([])
  expect(await search(`a-${uid}.example`)).toEqual([])
})

test('fewer than 3 letters or digits match no names', async () => {
  const uid = generateUID().toLowerCase()
  const twoLetterOrgId = await insertSupportOrg([], `${uid.slice(0, 2)} two letters`)
  expect(await search(uid.slice(0, 2))).not.toContain(twoLetterOrgId)
})

test('% and _ in a search are text', async () => {
  const uid = generateUID().toLowerCase()
  const [percentOrgId, , underscoreOrgId] = await Promise.all([
    insertSupportOrg([], `50% ${uid}`),
    insertSupportOrg([], `50x ${uid}`),
    insertSupportOrg([], `a_b ${uid}`),
    insertSupportOrg([], `axb ${uid}`)
  ])
  expect(await search(`50% ${uid}`)).toEqual([percentOrgId])
  expect(await search(`a_b ${uid}`)).toEqual([underscoreOrgId])
})

test('results stop at first', async () => {
  const uid = generateUID().toLowerCase()
  await Promise.all([1, 2, 3, 4, 5].map((orgNumber) => insertSupportOrg([], `${uid} ${orgNumber}`)))
  expect(await search(uid, 3)).toHaveLength(3)
})

const isReadByIndexCondition = (node: PlanNode) =>
  node['Node Type'] === 'Bitmap Heap Scan' || node['Index Cond'] !== undefined

describe('with as many organizations as a real database', () => {
  const PLANNER_ORGANIZATION_COUNT = 5000
  const plannerOrgIdPrefix = `plannerOrg-${generateUID()}-`

  beforeAll(async () => {
    await pg
      .insertInto('Organization')
      .values(
        Array.from({length: PLANNER_ORGANIZATION_COUNT}, (_, orgNumber) => ({
          id: `${plannerOrgIdPrefix}${orgNumber}`,
          name: `Planner org ${orgNumber}`
        }))
      )
      .execute()
    await sql`ANALYZE "Organization"`.execute(pg)
  })

  afterAll(async () => {
    await pg.deleteFrom('Organization').where('id', 'like', `${plannerOrgIdPrefix}%`).execute()
  })

  test('the search reads organizations only through indexes', async () => {
    const plan = await explainQuery(
      selectSupportOrganizations({search: 'acme.example.com', first: 8}).compile(),
      {onlyIndexConditions: true}
    )
    const planNodes = flattenPlan(plan)
    expect(
      planNodes.filter((node) => node['Relation Name'] && !isReadByIndexCondition(node))
    ).toEqual([])
    expect(
      planNodes.filter((node) => node['Index Cond']).map((node) => node['Index Name'])
    ).toEqual(
      expect.arrayContaining([
        'idx_Organization_name_trgm',
        'Organization_pkey',
        'idx_Organization_activeDomain',
        'SAMLDomain_pkey',
        expect.stringMatching(/^idx_OrganizationApprovedDomain_(orgId_)?domain$/)
      ])
    )
  })

  test.each(['%_\\', '...', 'a..', '😀😀'])(
    'a search of %j, with fewer than 3 letters or digits, reads organizations only by key',
    async (letterlessSearch) => {
      const plan = await explainQuery(
        selectSupportOrganizations({search: letterlessSearch, first: 8}).compile(),
        {onlyIndexConditions: true}
      )
      const organizationScans = flattenPlan(plan).filter(
        (node) => node['Relation Name'] === 'Organization'
      )
      expect(organizationScans.length).toBeGreaterThan(0)
      expect(organizationScans.filter((node) => !isReadByIndexCondition(node))).toEqual([])
    }
  )
})
