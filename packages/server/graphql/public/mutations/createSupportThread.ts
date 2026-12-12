import {GraphQLError} from 'graphql'
import type {NonEmptyArray} from 'parabol-client/types/generics'
import type {NewSupportThreadMember} from '../../../support/insertSupportThreadMembers'
import parseSupportMessageContent from '../../../support/parseSupportMessageContent'
import publishSupportThreadEvent from '../../../support/publishSupportThreadEvent'
import startSupportThread from '../../../support/startSupportThread'
import {getUserId} from '../../../utils/authorization'
import type {DataLoaderWorker} from '../../graphql'
import type {MutationResolvers} from '../resolverTypes'

const getStaffStartMembers = async (
  orgId: string,
  viewerId: string,
  dataLoader: DataLoaderWorker
): Promise<NonEmptyArray<NewSupportThreadMember>> => {
  const [org, billingLeaderIds] = await Promise.all([
    dataLoader.get('organizations').load(orgId),
    dataLoader.get('billingLeadersIdsByOrgId').load(orgId)
  ])
  if (!org) {
    throw new GraphQLError('Organization not found', {extensions: {code: 'NOT_FOUND'}})
  }
  const otherBillingLeaderIds = billingLeaderIds.filter((userId) => userId !== viewerId)
  if (otherBillingLeaderIds.length === 0) {
    throw new GraphQLError(`${org.name} has no billing leaders to write to`, {
      extensions: {code: 'CONFLICT'}
    })
  }
  return [
    {userId: viewerId, isStaff: true},
    ...otherBillingLeaderIds.map((userId) => ({userId, isStaff: false}))
  ]
}

const createSupportThread: MutationResolvers['createSupportThread'] = async (
  _source,
  {orgId, content, isStaffStarted},
  {authToken, dataLoader, socketId: mutatorId}
) => {
  const viewerId = getUserId(authToken)
  const operationId = dataLoader.share()
  const isStaffStart = !!isStaffStarted
  const draftMessage = parseSupportMessageContent(content, [{scope: 'User', scopeCode: viewerId}])
  const newMembers: NonEmptyArray<NewSupportThreadMember> = isStaffStart
    ? await getStaffStartMembers(orgId, viewerId, dataLoader)
    : [{userId: viewerId, isStaff: false}]
  const {threadId, isReplay} = await startSupportThread({
    orgId,
    isStaffStart,
    draftMessage,
    newMembers,
    authToken,
    dataLoader
  })
  dataLoader.clearAll(['supportThreads', 'supportMessages'])
  const data = {threadId}
  if (!isReplay) {
    await publishSupportThreadEvent('CreateSupportThreadPayload', data, {
      isStaffOnly: false,
      dataLoader,
      subOptions: {mutatorId, operationId}
    })
  }
  return data
}

export default createSupportThread
