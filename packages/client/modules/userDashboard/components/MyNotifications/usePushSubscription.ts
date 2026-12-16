import {useEffect, useState} from 'react'
import useAtmosphere from '../../../../hooks/useAtmosphere'
import useAddPushSubscriptionMutation from '../../../../mutations/useAddPushSubscriptionMutation'
import getPushState from './getPushState'

const isPushSupported = () =>
  !!window.__ACTION__.vapidPublicKey &&
  'serviceWorker' in navigator &&
  'PushManager' in window &&
  'Notification' in window

/** This browser's own push state, and a way to turn it on. Each browser is asked and subscribed separately */
const usePushSubscription = (savedEndpoints: readonly string[]) => {
  const atmosphere = useAtmosphere()
  const [addPushSubscription, isSaving] = useAddPushSubscriptionMutation()
  const isSupported = isPushSupported()
  const [permission, setPermission] = useState<NotificationPermission>(() =>
    isSupported ? Notification.permission : 'default'
  )
  const [browserEndpoint, setBrowserEndpoint] = useState<string | null>()
  const [isSubscribing, setIsSubscribing] = useState(false)

  useEffect(() => {
    if (!isSupported) return
    let isMounted = true
    navigator.serviceWorker.ready
      .then((registration) => registration.pushManager.getSubscription())
      .then((subscription) => subscription?.endpoint ?? null)
      .catch(() => null)
      .then((endpoint) => {
        if (isMounted) setBrowserEndpoint(endpoint)
      })
    return () => {
      isMounted = false
    }
  }, [isSupported])

  const subscribe = async () => {
    const nextPermission = await Notification.requestPermission()
    setPermission(nextPermission)
    if (nextPermission !== 'granted') return
    const {pushManager} = await navigator.serviceWorker.ready
    const options = {userVisibleOnly: true, applicationServerKey: window.__ACTION__.vapidPublicKey}
    // a subscription made with keys the server no longer uses must go before a new one can be made
    const subscription = await pushManager.subscribe(options).catch(async () => {
      const staleSubscription = await pushManager.getSubscription()
      await staleSubscription?.unsubscribe()
      return pushManager.subscribe(options)
    })
    const {endpoint, keys} = subscription.toJSON()
    if (!endpoint || !keys?.p256dh || !keys.auth) throw new Error('The browser gave no push keys')
    // a subscription the server refused must not stay behind in the browser, or it would look on and deliver nothing
    const forgetSubscription = () => {
      subscription.unsubscribe().catch(() => {})
      showSubscribeError()
    }
    addPushSubscription({
      variables: {endpoint, p256dh: keys.p256dh, auth: keys.auth},
      onCompleted: (_res, errors) => {
        if (errors?.length) forgetSubscription()
        else setBrowserEndpoint(endpoint)
      },
      onError: forgetSubscription
    })
  }

  const showSubscribeError = () => {
    atmosphere.eventEmitter.emit('addSnackbar', {
      key: 'pushSubscribeError',
      message: 'This browser could not turn on notifications',
      autoDismiss: 5
    })
  }

  const turnOn = () => {
    setIsSubscribing(true)
    subscribe()
      .catch(showSubscribeError)
      .finally(() => setIsSubscribing(false))
  }

  return {
    pushState: getPushState({isSupported, permission, browserEndpoint, savedEndpoints}),
    turnOn,
    isTurningOn: isSubscribing || isSaving
  }
}

export default usePushSubscription
