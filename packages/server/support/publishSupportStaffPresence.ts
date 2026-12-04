import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import {getNewDataLoader} from '../dataloader/getNewDataLoader'
import getKysely from '../postgres/getKysely'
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
    const openStaffThreads = await getKysely()
      .selectFrom('SupportThreadMember')
      .innerJoin('SupportThread', 'SupportThread.id', 'SupportThreadMember.threadId')
      .select('SupportThread.id')
      .where('SupportThreadMember.userId', '=', staffUserId)
      .where('SupportThreadMember.isStaff', '=', true)
      .where('SupportThread.status', '=', 'open')
      .execute()
    await Promise.all(
      openStaffThreads.map(async ({id: threadId}) => {
        const customerIds = await getSupportThreadCustomerIds(threadId, dataLoader)
        const presenceData = isOnline ? {threadId, isStaffOnline: true} : {threadId}
        customerIds.forEach((customerId) => {
          publish(
            SubscriptionChannel.NOTIFICATION,
            customerId,
            'UpdateSupportStaffPresencePayload',
            presenceData
          )
        })
      })
    )
  } finally {
    dataLoader.dispose()
  }
}
