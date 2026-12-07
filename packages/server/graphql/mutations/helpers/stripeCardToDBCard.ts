import {upperFirst} from 'parabol-client/utils/upperFirst'
import type Stripe from 'stripe'

export const stripeCardToDBCard = (card: Stripe.PaymentMethod.Card) => {
  const {brand, exp_month, exp_year, last4} = card
  const expiryMonth = exp_month.toString().padStart(2, '0')
  const expiryYear = exp_year.toString().slice(2)
  const expiry = `${expiryMonth}/${expiryYear}`
  return {
    brand: upperFirst(brand),
    expiry,
    last4: Number(last4)
  }
}
