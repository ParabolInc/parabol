import formatCardLast4 from '../../../billing/helpers/formatCardLast4'
import type {CreditCardResolvers} from '../resolverTypes'

const CreditCard: CreditCardResolvers = {
  last4: ({last4}) => formatCardLast4(last4)
}

export default CreditCard
