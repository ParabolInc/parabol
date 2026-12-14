export type PushState = 'unsupported' | 'checking' | 'off' | 'blocked' | 'on'

interface BrowserPush {
  isSupported: boolean
  permission: NotificationPermission
  /** undefined until the browser has said whether it holds a subscription, null when it holds none */
  browserEndpoint: string | null | undefined
  /** The push service address of each browser the server sends to for this user */
  savedEndpoints: readonly string[]
}

/** Whether this browser shows the user's notifications. A subscription the server does not know about counts for nothing */
const getPushState = ({
  isSupported,
  permission,
  browserEndpoint,
  savedEndpoints
}: BrowserPush): PushState => {
  if (!isSupported) return 'unsupported'
  if (permission === 'denied') return 'blocked'
  if (browserEndpoint === undefined) return 'checking'
  const isSaved = !!browserEndpoint && savedEndpoints.includes(browserEndpoint)
  return isSaved && permission === 'granted' ? 'on' : 'off'
}

export default getPushState
