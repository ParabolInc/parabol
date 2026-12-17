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

const resolveMattermost = (providers: object[]) => {
  const load = jest.fn(async () => providers)
  const context = {dataLoader: {get: () => ({load})}} as unknown as GQLContext
  const resolve = OrgIntegrationProviders.mattermost as (
    ...args: [{orgId: string}, object, GQLContext, GraphQLResolveInfo]
  ) => Promise<object | null>
  return resolve({orgId}, {}, context, {} as GraphQLResolveInfo)
}

test("the org's own plugin server", async () => {
  expect(await resolveMattermost([globalPlugin, orgWebhook, orgPlugin])).toBe(orgPlugin)
})

test('null when only the instance or a webhook has a Mattermost server', async () => {
  expect(await resolveMattermost([globalPlugin, orgWebhook])).toBeNull()
})
