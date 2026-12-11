import type {IntegrationLogin, ViewerOrganization} from './integrationLoginTypes'

/** How much of an organization a login is used in */
export type IntegrationOrgUse = 'none' | 'all' | 'some'

export const INTEGRATION_ORG_USE_LABELS: Record<IntegrationOrgUse, string> = {
  none: 'Not used',
  all: 'All teams',
  some: 'Some teams'
}

export const isIntegrationOrgUse = (value: string): value is IntegrationOrgUse =>
  Object.hasOwn(INTEGRATION_ORG_USE_LABELS, value)

export const getIntegrationOrgUses = (
  login: Pick<IntegrationLogin, 'organizations' | 'teams'>,
  viewerOrganizations: readonly ViewerOrganization[]
) =>
  Object.fromEntries(
    viewerOrganizations.map(({id: orgId}): [string, IntegrationOrgUse] => {
      if (login.organizations.some(({id}) => id === orgId)) return [orgId, 'all']
      return [orgId, login.teams.some((team) => team.orgId === orgId) ? 'some' : 'none']
    })
  )
