import type {DataLoaderWorker} from '../graphql/graphql'
import {type FeatureFlag, type FeatureFlagName, getFeatureFlag} from '../utils/featureFlags'

const getOwnerIds = async (
  userId: string,
  scope: FeatureFlag['scope'],
  dataLoader: DataLoaderWorker
) => {
  switch (scope) {
    case 'User':
      return [userId]
    case 'Team':
      return dataLoader.get('teamIdsByUserId').load(userId)
    case 'Organization': {
      const organizationUsers = await dataLoader.get('organizationUsersByUserId').load(userId)
      return organizationUsers.map(({orgId}) => orgId)
    }
  }
}

const isFeatureOnForUser = async (
  userId: string,
  featureName: FeatureFlagName,
  dataLoader: DataLoaderWorker
) => {
  const {scope} = getFeatureFlag(featureName)
  const ownerIds = await getOwnerIds(userId, scope, dataLoader)
  const ownerFlagStates = await Promise.all(
    ownerIds.map((ownerId) => dataLoader.get('featureFlagByOwnerId').load({ownerId, featureName}))
  )
  return ownerFlagStates.some(Boolean)
}

export default isFeatureOnForUser
