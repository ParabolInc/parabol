import OAuthScopeEnum from '../graphql/public/types/OAuthScopeEnum'
import getKysely from '../postgres/getKysely'
import SupportThreadId from '../support/SupportThreadId'
import {createPatBearerToken, sendPublic} from './common'
import {getOAuthAccessToken} from './oauthClient'
import {allGrants, seedForNewCustomer} from './supportTestHelpers'

const pg = getKysely()

afterAll(async () => {
  await pg.destroy()
})

const UPLOAD_USER_ASSET = `
  mutation UploadUserAssetMutation($file: File!, $scope: AssetScopeEnum!, $scopeKey: ID!) {
    uploadUserAsset(file: $file, scope: $scope, scopeKey: $scopeKey) {
      url
    }
  }
`

const EMBED_USER_ASSET = `
  mutation EmbedUserAssetMutation($url: URL!, $scope: AssetScopeEnum!, $scopeKey: ID!) {
    embedUserAsset(url: $url, scope: $scope, scopeKey: $scopeKey) {
      url
    }
  }
`

const REFUSED_MESSAGE = "Access tokens can't use support attachments"
const EVERY_SCOPE = Object.values(OAuthScopeEnum).join(' ')

const getPat = (cookie: string) =>
  createPatBearerToken(cookie, Object.keys(OAuthScopeEnum), allGrants)

const uploadToSupport = (bearerToken: string, scope: string, scopeKey: string) =>
  sendPublic({
    query: UPLOAD_USER_ASSET,
    variables: {file: null, scope, scopeKey},
    uploadables: {file: new File(['hello'], 'notes.txt', {type: 'text/plain'})},
    bearerToken
  })

const embedIntoSupport = (bearerToken: string, scope: string, scopeKey: string) =>
  sendPublic({
    query: EMBED_USER_ASSET,
    variables: {url: 'https://example.com/a.png', scope, scopeKey},
    bearerToken
  })

const expectRefused = (res: {errors?: {message: string; extensions?: {code: string}}[]}) => {
  expect(res.errors?.[0]?.extensions?.code).toBe('FORBIDDEN')
  expect(res.errors?.[0]?.message).toBe(REFUSED_MESSAGE)
}

test('a PAT holding every scope cannot upload to a support thread', async () => {
  const {customer, threadId} = await seedForNewCustomer()
  const res = await uploadToSupport(
    await getPat(customer.cookie),
    'Support',
    SupportThreadId.join(threadId)
  )
  expectRefused(res)
})

test('an OAuth access token holding every scope cannot upload to a support thread', async () => {
  const {customer, threadId} = await seedForNewCustomer()
  const res = await uploadToSupport(
    await getOAuthAccessToken(customer.cookie, EVERY_SCOPE),
    'Support',
    SupportThreadId.join(threadId)
  )
  expectRefused(res)
})

test('a PAT and an OAuth access token cannot embed into a support thread', async () => {
  const {customer, threadId} = await seedForNewCustomer()
  const scopeKey = SupportThreadId.join(threadId)
  const tokens = [
    await getPat(customer.cookie),
    await getOAuthAccessToken(customer.cookie, EVERY_SCOPE)
  ]
  for (const token of tokens) {
    for (const scope of ['Support', 'SupportNote']) {
      expectRefused(await embedIntoSupport(token, scope, scopeKey))
    }
  }
})
