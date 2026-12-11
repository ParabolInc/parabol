import {fetch} from '@whatwg-node/fetch'

/** The account's id and, when the grant covers it, its email */
const fetchGoogleUser = async (accessToken: string) => {
  const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: {Authorization: `Bearer ${accessToken}`}
  })
  if (!res.ok) return new Error(`Google: could not read the authorized user (${res.status})`)
  const {sub, email} = (await res.json()) as {sub?: string; email?: string}
  if (!sub) return new Error('Google: user has no id')
  return {providerUserId: sub, accountName: email ?? null}
}

export default fetchGoogleUser
