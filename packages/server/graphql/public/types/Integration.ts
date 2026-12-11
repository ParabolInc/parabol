import {CipherId} from '../../../utils/CipherId'
import isValid from '../../isValid'
import type {IntegrationResolvers} from '../resolverTypes'

const Integration: IntegrationResolvers = {
  id: ({id}) => CipherId.toClient(id, 'integration'),
  provider: ({providerId}, _args, {dataLoader}) => {
    return dataLoader.get('integrationProviders').loadNonNull(providerId)
  },
  isDefault: ({isDefault, isActive}) => isDefault && isActive,
  organizations: async ({id, userId}, _args, {dataLoader}) => {
    const [assignments, organizationUsers] = await Promise.all([
      dataLoader.get('integrationAssignmentsByIntegrationId').load(id),
      dataLoader.get('organizationUsersByUserId').load(userId)
    ])
    const orgIds = assignments
      .map(({orgId}) => orgId)
      .filter(isValid)
      .filter((orgId) =>
        organizationUsers.some((organizationUser) => organizationUser.orgId === orgId)
      )
    return (await dataLoader.get('organizations').loadMany(orgIds)).filter(isValid)
  },
  teams: async ({id}, _args, {authToken, dataLoader}) => {
    const assignments = await dataLoader.get('integrationAssignmentsByIntegrationId').load(id)
    const teamIds = assignments
      .map(({teamId}) => teamId)
      .filter(isValid)
      .filter((teamId) => authToken.tms.includes(teamId))
    return (await dataLoader.get('teams').loadMany(teamIds)).filter(isValid)
  }
}

export default Integration
