import {Response} from '@whatwg-node/fetch'
import type {DataLoaderWorker} from '../../../graphql/graphql'
import loadNotifyTargets from '../../../notifications/loadNotifyTargets'
import type {TeamMemberIntegrationAuth, User} from '../../../postgres/types'
import type {
  IntegrationProviderMattermostPlugin,
  IntegrationProviderMattermostWebhook,
  TIntegrationProvider
} from '../../../postgres/types/IntegrationProvider'
import {postUntrusted} from '../../../utils/fetchUntrusted'
import type {NotifyTarget} from '../../platform/ServerIntegrationDefinition'
import {loadMattermostNotifiers} from '../MattermostNotifier'

jest.mock('../../../utils/fetchUntrusted', () => ({postUntrusted: jest.fn()}))
jest.mock('../../../notifications/loadNotifyTargets', () => ({
  __esModule: true,
  default: jest.fn()
}))

const mockPostUntrusted = jest.mocked(postUntrusted)
const mockLoadNotifyTargets = jest.mocked(loadNotifyTargets)

const teamId = 'team1'
const user = {id: 'user1'} as User
const serverBaseUrl = 'https://mattermost.example.com'
const dataLoader = {} as DataLoaderWorker

const pluginProvider = (sharedSecret: string | null) =>
  ({
    id: 1,
    service: 'mattermost',
    authStrategy: 'sharedSecret',
    scope: sharedSecret ? 'global' : 'org',
    serverBaseUrl,
    sharedSecret
  }) as IntegrationProviderMattermostPlugin

const webhookProvider = {
  id: 2,
  service: 'mattermost',
  authStrategy: 'webhook',
  teamId,
  webhookUrl: 'https://mattermost.example.com/hooks/abc'
} as IntegrationProviderMattermostWebhook

const linkedChannel = (
  provider: TIntegrationProvider,
  channelId: string,
  accessToken: string | null
): NotifyTarget => ({
  auth: {
    service: 'mattermost',
    providerUserId: channelId,
    accessToken
  } as TeamMemberIntegrationAuth,
  provider,
  channelId
})

const notify = async (targets: NotifyTarget[]) => {
  mockLoadNotifyTargets.mockResolvedValue(targets)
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

test('without a shared secret, a linked channel carries the token the plugin gave for it', async () => {
  const provider = pluginProvider(null)
  const requests = await notify([
    linkedChannel(provider, 'channelWithToken', 'channel-token'),
    linkedChannel(provider, 'channelWithoutToken', null)
  ])
  expect(requests).toHaveLength(1)
  const [request] = requests
  expect(request!.url).toBe(`${serverBaseUrl}/plugins/co.parabol.action/notify/channelWithToken`)
  expect(request!.headers.Authorization).toBe('Bearer channel-token')
  expect(request!.headers.Signature).toBeUndefined()
})

test('with a shared secret, every linked channel is signed and no bearer token is sent', async () => {
  const provider = pluginProvider('shared-secret')
  const requests = await notify([
    linkedChannel(provider, 'channelWithToken', 'channel-token'),
    linkedChannel(provider, 'channelWithoutToken', null)
  ])
  expect(requests.map(({url}) => url).toSorted()).toEqual([
    `${serverBaseUrl}/plugins/co.parabol.action/notify/channelWithToken`,
    `${serverBaseUrl}/plugins/co.parabol.action/notify/channelWithoutToken`
  ])
  for (const {headers} of requests) {
    expect(headers.Signature).toEqual(expect.any(String))
    expect(headers.Authorization).toBeUndefined()
  }
})

test('a webhook posts to its own URL with nothing to sign', async () => {
  const requests = await notify([
    {
      auth: {service: 'mattermost', accessToken: null} as TeamMemberIntegrationAuth,
      provider: webhookProvider,
      channelId: null
    }
  ])
  expect(requests).toEqual([
    {
      url: 'https://mattermost.example.com/hooks/abc',
      headers: expect.not.objectContaining({Authorization: expect.anything()})
    }
  ])
})
