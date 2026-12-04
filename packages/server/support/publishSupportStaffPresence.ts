import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import {getNewDataLoader} from '../dataloader/getNewDataLoader'
import publish from '../utils/publish'
import getSupportThreadCustomerIds from './getSupportThreadCustomerIds'

export default async function publishSupportStaffPresence(
  staffUserId: string,
  isOnline: boolean
): Promise<void> {
  const dataLoader = getNewDataLoader('publishSupportStaffPresence')
  try {
    const staffUser = await dataLoader.get('users').load(staffUserId)
    if (staffUser?.rol !== 'su') return
    const memberThreads = await dataLoader.get('supportThreadsByUserId').load(staffUserId)
    const openThreads = memberThreads.filter(({status}) => status === 'open')
    await Promise.all(
      openThreads.map(async ({id: threadId}) => {
        const members = await dataLoader.get('supportThreadMembersByThreadId').load(threadId)
        const isStaffMember = members.some(({userId, isStaff}) => userId === staffUserId && isStaff)
        if (!isStaffMember) return
        const customerIds = await getSupportThreadCustomerIds(threadId, dataLoader)
        const data = isOnline ? {threadId, isStaffOnline: true} : {threadId}
        customerIds.forEach((customerId) => {
          publish(
            SubscriptionChannel.NOTIFICATION,
            customerId,
            'UpdateSupportStaffPresencePayload',
            data
          )
        })
      })
    )
  } finally {
    dataLoader.dispose()
  }
}
