import {
  getDefaultTemplate,
  getHealthTeamIds,
  getRunningTeam,
  getTemplateGroups,
  getTemplateTeams
} from '../templateSelection'

const template = (id: string, scope: string, teamId = 't1', orgId = 'o1') => ({
  id,
  scope,
  teamId,
  orgId,
  lastUsedAt: null as string | null,
  updatedAt: '2026-01-01T00:00:00.000Z'
})
const usedOn = <T extends ReturnType<typeof template>>(listedTemplate: T, lastUsedAt: string) => ({
  ...listedTemplate,
  lastUsedAt
})
const team = (id: string, orgId = 'o1', tier = 'starter') => ({id, orgId, tier, name: id})

const fourLs = template('fourLs', 'PUBLIC')
const startStop = template('startStop', 'PUBLIC')
const madSadGlad = template('madSadGlad', 'PUBLIC')
const productRetro = template('productRetro', 'TEAM', 't2', 'o1')
const orgRetro = template('orgRetro', 'ORGANIZATION', 't3', 'o2')
const featuredIds = ['startStop', 'fourLs', 'notOnThisServer']

test('the team’s own pick comes first', () => {
  expect(getDefaultTemplate([fourLs, startStop, productRetro], 'productRetro', featuredIds)).toBe(
    productRetro
  )
})

test('without a pick, the first of Parabol’s short list is used', () => {
  expect(getDefaultTemplate([fourLs, startStop], null, featuredIds)).toBe(startStop)
  expect(getDefaultTemplate([fourLs, startStop], 'gone', featuredIds)).toBe(startStop)
})

test('without a short list, the first public template is used', () => {
  expect(getDefaultTemplate([productRetro, madSadGlad], undefined, [])).toBe(madSadGlad)
  expect(getDefaultTemplate([productRetro], undefined, [])).toBe(productRetro)
  expect(getDefaultTemplate([], undefined, featuredIds)).toBeUndefined()
})

test('a public template can run on any team, an organization’s only on its teams', () => {
  const teams = [team('t1', 'o1'), team('t2', 'o1'), team('t3', 'o2')]
  expect(getTemplateTeams(teams, startStop)).toBe(teams)
  expect(getTemplateTeams(teams, undefined)).toBe(teams)
  expect(getTemplateTeams(teams, orgRetro).map(({id}) => id)).toEqual(['t3'])
  expect(getTemplateTeams(teams, productRetro).map(({id}) => id)).toEqual(['t2'])
})

test('the chosen team runs the meeting unless the template is another team’s', () => {
  const teams = [team('t1'), team('t2')]
  expect(getRunningTeam(teams, 't2', startStop)?.id).toBe('t2')
  expect(getRunningTeam([team('t2')], 't1', productRetro)?.id).toBe('t2')
})

test('Parabol’s group follows its short list and leaves the rest for the full list', () => {
  const groups = getTemplateGroups(
    [fourLs, madSadGlad, startStop, productRetro, orgRetro],
    featuredIds,
    undefined
  )
  expect(groups.parabol).toEqual([startStop, fourLs])
  expect(groups.yours).toEqual([productRetro, orgRetro])
  expect(groups.unlistedCount).toBe(1)
})

test('a template picked from the full list joins its group', () => {
  expect(
    getTemplateGroups([fourLs, madSadGlad, startStop], featuredIds, 'madSadGlad').parabol
  ).toEqual([startStop, fourLs, madSadGlad])
})

test('a type without a short list shows all of Parabol’s templates', () => {
  expect(getTemplateGroups([fourLs, madSadGlad], [], undefined).parabol).toEqual([
    fourLs,
    madSadGlad
  ])
})

test('yours shows the five most recently used, and keeps an older pick in view', () => {
  const customTemplates = ['a', 'b', 'c', 'd', 'e', 'f'].map((id, idx) =>
    usedOn(template(id, 'TEAM'), `2026-0${idx + 1}-01T00:00:00.000Z`)
  )
  const groups = getTemplateGroups(customTemplates, featuredIds, 'a')
  expect(groups.yours.map(({id}) => id)).toEqual(['f', 'e', 'd', 'c', 'b', 'a'])
  expect(getTemplateGroups(customTemplates, featuredIds, undefined).unlistedCount).toBe(1)
})

test('Team Health starts for the running team until teams are chosen', () => {
  expect(getHealthTeamIds(null, [team('t1'), team('t2')], 't2')).toEqual(['t2'])
  expect(getHealthTeamIds(null, [], undefined)).toEqual([])
})

test('Team Health keeps only the chosen teams the template allows', () => {
  const templateTeams = [team('t1'), team('t2')]
  expect(getHealthTeamIds(['t1', 't3'], templateTeams, 't2')).toEqual(['t1'])
  expect(getHealthTeamIds(['t3'], templateTeams, 't2')).toEqual(['t2'])
  expect(getHealthTeamIds([], templateTeams, 't2')).toEqual([])
})
