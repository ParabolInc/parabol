import {
  filterTemplates,
  getBrowseFilters,
  getSearchDocument,
  orderForBrowsing
} from '../browseTemplates'

const template = (
  id: string,
  category: string,
  scope = 'PUBLIC',
  lastUsedAt: string | null = null
) => ({
  id,
  category,
  scope,
  teamId: 't1',
  orgId: 'o1',
  lastUsedAt,
  updatedAt: '2026-01-01T00:00:00.000Z'
})

const startStop = template('startStop', 'retrospective')
const fourLs = template('fourLs', 'retrospective')
const blameless = template('blameless', 'postmortem')
const kickoff = template('kickoff', 'premortem')
const lastRelease = template('lastRelease', 'postmortem')
const productRetro = template('productRetro', 'retrospective', 'TEAM', '2026-03-01T00:00:00.000Z')
const orgRetro = template('orgRetro', 'feedback', 'ORGANIZATION', '2026-04-01T00:00:00.000Z')
const retroTemplates = [startStop, fourLs, blameless, kickoff, lastRelease, productRetro, orgRetro]

test('filters count from the data, largest category first, and drop empty ones', () => {
  expect(getBrowseFilters(retroTemplates, ['fourLs'])).toEqual([
    {id: 'all', label: 'All', count: 7},
    {id: 'yours', label: 'Yours', count: 2},
    {id: 'favorites', label: 'Favorites', count: 1},
    {id: 'category:retrospective', label: 'Sprints', count: 3},
    {id: 'category:postmortem', label: 'Incidents and launches', count: 2},
    {id: 'category:premortem', label: 'Before a project', count: 1},
    {id: 'category:feedback', label: 'Feedback', count: 1}
  ])
})

test('a type with one category and no favorites shows only All and Yours', () => {
  const healthTemplates = [template('bagel', 'teamHealth'), template('mine', 'teamHealth', 'TEAM')]
  expect(getBrowseFilters(healthTemplates, []).map(({id}) => id)).toEqual(['all', 'yours'])
})

test('each filter keeps its own templates', () => {
  expect(filterTemplates(retroTemplates, 'all', [])).toBe(retroTemplates)
  expect(filterTemplates(retroTemplates, 'yours', [])).toEqual([productRetro, orgRetro])
  expect(filterTemplates(retroTemplates, 'favorites', ['kickoff'])).toEqual([kickoff])
  expect(filterTemplates(retroTemplates, 'category:postmortem', [])).toEqual([
    blameless,
    lastRelease
  ])
})

test('browsing lists recent custom templates, then the short list, then the rest', () => {
  expect(orderForBrowsing(retroTemplates, ['fourLs', 'startStop']).map(({id}) => id)).toEqual([
    'orgRetro',
    'productRetro',
    'fourLs',
    'startStop',
    'blameless',
    'kickoff',
    'lastRelease'
  ])
})

test('search reads names, columns, dimensions, questions, teams and category words', () => {
  const searchDocument = getSearchDocument({
    name: 'Sailboat',
    type: 'retrospective',
    category: 'strategy',
    team: {name: 'Design'},
    prompts: [{question: 'Wind in the sails', description: 'What helps us?'}]
  })
  for (const word of [
    'sailboat',
    'wind in the sails',
    'what helps us',
    'design',
    'planning',
    'okrs'
  ]) {
    expect(searchDocument).toContain(word)
  }
  const pokerDocument = getSearchDocument({
    name: 'Estimated Effort',
    type: 'poker',
    category: 'estimation',
    team: {name: 'Parabol'},
    dimensions: [{name: 'Story Points', description: '', selectedScale: {name: 'Fibonacci'}}]
  })
  expect(pokerDocument).toContain('sprint poker')
  expect(pokerDocument).toContain('fibonacci')
  const healthDocument = getSearchDocument({
    name: 'Bagel',
    type: 'teamHealth',
    category: 'teamHealth',
    team: {name: 'Parabol'},
    questions: [{question: 'We can take risks', category: {name: 'Psychological Safety'}}]
  })
  expect(healthDocument).toContain('psychological safety')
})
