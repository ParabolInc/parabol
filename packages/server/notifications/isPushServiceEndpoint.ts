// The browser hands us this URL and the server then posts to it, so only the push services browsers really use are allowed
const PUSH_SERVICE_HOSTS = [
  // Chrome, Edge on Android, and other Chromium browsers
  /^fcm\.googleapis\.com$/,
  // Chrome's pre-release channels and Chrome for Testing
  /^jmt17\.google\.com$/,
  /^[a-z0-9-]+\.push\.services\.mozilla\.com$/,
  /^[a-z0-9-]+\.notify\.windows\.com$/,
  // Safari and installed web apps on iOS
  /^[a-z0-9-]+\.push\.apple\.com$/
]

const MAX_ENDPOINT_LENGTH = 1000

const isPushServiceEndpoint = (endpoint: string) => {
  if (endpoint.length > MAX_ENDPOINT_LENGTH || !URL.canParse(endpoint)) return false
  const {protocol, hostname, username, password, port} = new URL(endpoint)
  if (protocol !== 'https:' || username || password || port) return false
  return PUSH_SERVICE_HOSTS.some((host) => host.test(hostname))
}

export default isPushServiceEndpoint
