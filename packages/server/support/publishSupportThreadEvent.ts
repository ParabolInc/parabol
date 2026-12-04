import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import type {DataLoaderWorker} from '../graphql/graphql'
import publish, {type SubOptions, type SubscriptionPayloadName} from '../utils/publish'
import getSupportThreadCustomerIds from './getSupportThreadCustomerIds'
import SUPPORT_STAFF_CHANNEL from './SUPPORT_STAFF_CHANNEL'

export type SupportThreadEventName = SubscriptionPayloadName<SubscriptionChannel.NOTIFICATION> &
  SubscriptionPayloadName<SubscriptionChannel.SUPPORT>

export default async function publishSupportThreadEvent(
  type: SupportThreadEventName,
  data: {threadId: number} & Record<string, unknown>,
  {
    isStaffOnly,
    dataLoader,
    subOptions
  }: {isStaffOnly: boolean; dataLoader: DataLoaderWorker; subOptions: SubOptions}
): Promise<void> {
  const customerIds = isStaffOnly
    ? []
    : await getSupportThreadCustomerIds(data.threadId, dataLoader)
  customerIds.forEach((customerId) => {
    publish(SubscriptionChannel.NOTIFICATION, customerId, type, data, subOptions)
  })
  publish(SubscriptionChannel.SUPPORT, SUPPORT_STAFF_CHANNEL, type, data, subOptions)
}
