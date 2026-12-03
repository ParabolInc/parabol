import {upperFirst} from 'parabol-client/utils/upperFirst'
import formatCardLast4 from '../../../billing/helpers/formatCardLast4'
import type {NotifyPaymentRejectedResolvers} from '../resolverTypes'

const NotifyPaymentRejected: NotifyPaymentRejectedResolvers = {
  __isTypeOf: ({type}) => type === 'PAYMENT_REJECTED',
  organization: async ({orgId}, _args, {dataLoader}) => {
    return dataLoader.get('organizations').loadNonNull(orgId)
  },
  brand: ({brand}) => upperFirst(brand),
  last4: ({last4}) => formatCardLast4(last4)
}

export default NotifyPaymentRejected
