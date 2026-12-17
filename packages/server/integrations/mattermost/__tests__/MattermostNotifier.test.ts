import {Response} from '@whatwg-node/fetch'
import type {DataLoaderWorker} from '../../../graphql/graphql'
import type {User} from '../../../postgres/types'
import {postUntrusted} from '../../../utils/fetchUntrusted'
import loadMattermostPluginProvider from '../loadMattermostPluginProvider'
import {loadMattermostNotifiers} from '../MattermostNotifier'

jest.mock('../../../utils/fetchUntrusted', () => ({postUntrusted: jest.fn()}))
jest.mock('../loadMattermostPluginProvider', () => ({__esModule: true, default: jest.fn()}))
jest.mock('../../../notifications/loadNotifyTargets', () => ({
  __esModule: true,
  default: async () => []
}))

const mockPostUntrusted = jest.mocked(postUntrusted)
const mockLoadProvider = jest.mocked(loadMattermostPluginProvider)

const teamId = 'team1'
const user = {id: 'user1'} as User
const serverBaseUrl = 'https://mattermost.example.com'
const channelSettings = [
  {
    channelId: 'channelWithToken',
    events: ['meetingEnd'],
    webhookToken: 'channel-token',
    serverBaseUrl
  },
  {channelId: 'channelWithoutToken', events: ['meetingEnd'], webhookToken: null, serverBaseUrl},
  {
    channelId: 'channelFromPreviousServer',
    events: ['meetingEnd'],
    webhookToken: 'previous-server-token',
    serverBaseUrl: 'https://previous-mattermost.example.com'
  }
]
const dataLoader = {
  get: () => ({load: async () => channelSettings})
} as unknown as DataLoaderWorker

const notifyChannels = async (sharedSecret: string | null) => {
  mockLoadProvider.mockResolvedValue({
    id: 1,
    service: 'mattermost',
    authStrategy: 'sharedSecret',
    scope: sharedSecret ? 'global' : 'org',
    serverBaseUrl,
    sharedSecret
  } as Awaited<ReturnType<typeof loadMattermostPluginProvider>>)
  mockPostUntrusted.mockImplementation(async () => new Response(null, {status: 200}))
  const notifiers = await loadMattermostNotifiers({
    dataLoader,
    teamId,
    userId: user.id,
    event: 'meetingEnd'
  })
  await Promise.all(notifiers.map((notifier) => notifier.integrationUpdated(user)))
  return mockPostUntrusted.mock.calls.map(([url, init]) => ({
    url: String(url),
    headers: (init?.headers ?? {}) as Record<string, string>
  }))
}

test('without a shared secret, each channel gets its own bearer token', async () => {
  const requests = await notifyChannels(null)
  expect(requests).toHaveLength(1)
  const [request] = requests
  expect(request!.url).toBe(`${serverBaseUrl}/plugins/co.parabol.action/notify/channelWithToken`)
  expect(request!.headers.Authorization).toBe('Bearer channel-token')
  expect(request!.headers.Signature).toBeUndefined()
})

test('with a shared secret, every channel is signed and no bearer token is sent', async () => {
  const requests = await notifyChannels('shared-secret')
  expect(requests.map(({url}) => url).toSorted()).toEqual([
    `${serverBaseUrl}/plugins/co.parabol.action/notify/channelFromPreviousServer`,
    `${serverBaseUrl}/plugins/co.parabol.action/notify/channelWithToken`,
    `${serverBaseUrl}/plugins/co.parabol.action/notify/channelWithoutToken`
  ])
  for (const {headers} of requests) {
    expect(headers.Signature).toEqual(expect.any(String))
    expect(headers.Authorization).toBeUndefined()
  }
})

test('skips a channel linked from the server the org pinned before', async () => {
  const requests = await notifyChannels(null)
  expect(requests.map(({url}) => url)).not.toContain(
    `${serverBaseUrl}/plugins/co.parabol.action/notify/channelFromPreviousServer`
  )
  expect(requests.map(({headers}) => headers.Authorization)).not.toContain(
    'Bearer previous-server-token'
  )
})
