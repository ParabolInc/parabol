import graphql from 'babel-plugin-relay/macro'
import {commitMutation} from 'react-relay'
import type {endPushSubscriptionMutation as TEndPushSubscriptionMutation} from '../__generated__/endPushSubscriptionMutation.graphql'
import type Atmosphere from '../Atmosphere'

const mutation = graphql`
  mutation endPushSubscriptionMutation($endpoint: String!) {
    removePushSubscription(endpoint: $endpoint) {
      user {
        id
      }
    }
  }
`

// Signing out must not wait on a push service or a slow connection
const MAX_WAIT = 2000

const unsubscribe = async (atmosphere: Atmosphere) => {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return
  const registration = await navigator.serviceWorker.getRegistration()
  const subscription = await registration?.pushManager.getSubscription()
  if (!subscription) return
  const {endpoint} = subscription
  const isForgotten = new Promise<void>((resolve) => {
    commitMutation<TEndPushSubscriptionMutation>(atmosphere, {
      mutation,
      variables: {endpoint},
      onCompleted: () => resolve(),
      onError: () => resolve()
    })
  })
  await Promise.all([subscription.unsubscribe(), isForgotten])
}

/** Stops this browser showing the user's notifications, so whoever uses it after they sign out sees none of them */
const endPushSubscription = (atmosphere: Atmosphere) =>
  Promise.race([
    unsubscribe(atmosphere).catch(() => {}),
    new Promise<void>((resolve) => setTimeout(resolve, MAX_WAIT))
  ])

export default endPushSubscription
