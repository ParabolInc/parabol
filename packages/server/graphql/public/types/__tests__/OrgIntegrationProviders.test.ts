import type {GraphQLResolveInfo} from 'graphql'
import type {GQLContext} from '../../../graphql'
import OrgIntegrationProviders from '../OrgIntegrationProviders'

const orgId = 'org1'
const globalPlugin = {service: 'mattermost', authStrategy: 'sharedSecret', scope: 'global'}
const orgWebhook = {service: 'mattermost', authStrategy: 'webhook', scope: 'org', orgId}
const orgPlugin = {
  service: 'mattermost',
  authStrategy: 'sharedSecret',
  scope: 'org',
  orgId,
  serverBaseUrl: 'https://mattermost.example.com'
}

const resolveServerUrl = (providers: object[]) => {
  const load = jest.fn(async () => providers)
  const context = {dataLoader: {get: () => ({load})}} as unknown as GQLContext
  const resolve = OrgIntegrationProviders.mattermostServerUrl as (
    ...args: [{orgId: string}, object, GQLContext, GraphQLResolveInfo]
  ) => Promise<string | null>
  return resolve({orgId}, {}, context, {} as GraphQLResolveInfo)
}

test("the org's own plugin server", async () => {
  expect(await resolveServerUrl([globalPlugin, orgWebhook, orgPlugin])).toBe(
    'https://mattermost.example.com'
  )
})

test('null when only the instance or a webhook has a Mattermost server', async () => {
  expect(await resolveServerUrl([globalPlugin, orgWebhook])).toBeNull()
})
