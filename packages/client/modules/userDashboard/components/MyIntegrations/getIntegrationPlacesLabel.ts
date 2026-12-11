import type {IntegrationLogin, ViewerOrganization} from './integrationLoginTypes'

/** Where a login is used, e.g. "Halden Logistics · Northwind Labs: Growth, Platform", in the order the viewer's organizations are listed */
const getIntegrationPlacesLabel = (
  login: Pick<IntegrationLogin, 'organizations' | 'teams'>,
  viewerOrganizations: readonly ViewerOrganization[]
) => {
  const {organizations, teams} = login
  const wholeOrgIds = organizations.map(({id}) => id)
  const knownOrganizations = [...viewerOrganizations, ...organizations]
  const orgIds = [
    ...new Set([...knownOrganizations.map(({id}) => id), ...teams.map(({orgId}) => orgId)])
  ].filter((orgId) => wholeOrgIds.includes(orgId) || teams.some((team) => team.orgId === orgId))
  const places = orgIds.map((orgId) => {
    const orgName = knownOrganizations.find(({id}) => id === orgId)?.name
    if (wholeOrgIds.includes(orgId)) return orgName
    const teamNames = teams
      .filter((team) => team.orgId === orgId)
      .map(({name}) => name)
      .sort((a, b) => a.localeCompare(b))
      .join(', ')
    return orgName ? `${orgName}: ${teamNames}` : teamNames
  })
  return places.join(' · ') || 'Not used yet'
}

export default getIntegrationPlacesLabel
