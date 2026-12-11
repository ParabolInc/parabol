import getIntegrationPlacesLabel from '../getIntegrationPlacesLabel'

const viewerOrganizations = [
  {id: 'halden', name: 'Halden Logistics'},
  {id: 'northwind', name: 'Northwind Labs'}
]
const halden = {id: 'halden', name: 'Halden Logistics'}
const fleetApp = {id: 'fleet', name: 'Fleet App', orgId: 'halden'}
const platform = {id: 'platform', name: 'Platform', orgId: 'northwind'}
const growth = {id: 'growth', name: 'Growth', orgId: 'northwind'}

test('names an organization whose every team uses the login', () => {
  expect(getIntegrationPlacesLabel({organizations: [halden], teams: []}, viewerOrganizations)).toBe(
    'Halden Logistics'
  )
})

test('lists the teams of an organization that only partly uses the login', () => {
  expect(
    getIntegrationPlacesLabel({organizations: [], teams: [fleetApp]}, viewerOrganizations)
  ).toBe('Halden Logistics: Fleet App')
})

test("joins organizations in the viewer's order, with each one's teams by name", () => {
  expect(
    getIntegrationPlacesLabel(
      {organizations: [halden], teams: [platform, growth]},
      viewerOrganizations
    )
  ).toBe('Halden Logistics · Northwind Labs: Growth, Platform')
  expect(
    getIntegrationPlacesLabel(
      {organizations: [{id: 'northwind', name: 'Northwind Labs'}], teams: [fleetApp]},
      viewerOrganizations
    )
  ).toBe('Halden Logistics: Fleet App · Northwind Labs')
})

test('still names a team whose organization the viewer has left', () => {
  const orphanTeam = {id: 'orphan', name: 'Old Team', orgId: 'gone'}
  expect(
    getIntegrationPlacesLabel({organizations: [], teams: [orphanTeam]}, viewerOrganizations)
  ).toBe('Old Team')
})

test('leaves out a team whose whole organization already uses the login', () => {
  expect(
    getIntegrationPlacesLabel({organizations: [halden], teams: [fleetApp]}, viewerOrganizations)
  ).toBe('Halden Logistics')
})

test('says so when the login is used nowhere', () => {
  expect(getIntegrationPlacesLabel({organizations: [], teams: []}, viewerOrganizations)).toBe(
    'Not used yet'
  )
})
