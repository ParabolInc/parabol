import {readFileSync} from 'node:fs'
import path from 'node:path'
import {addResolversToSchema} from '@graphql-tools/schema'
import {buildSchema, type ExecutionResult, parse, subscribe} from 'graphql'
import AddIntegrationProviderPayload from '../graphql/public/types/AddIntegrationProviderPayload'
import IntegrationProviderOAuth1 from '../graphql/public/types/IntegrationProviderOAuth1'
import IntegrationProviderOAuth2 from '../graphql/public/types/IntegrationProviderOAuth2'
import IntegrationProviderSharedSecret from '../graphql/public/types/IntegrationProviderSharedSecret'
import IntegrationProviderWebhook from '../graphql/public/types/IntegrationProviderWebhook'

const mattermostPluginProvider = {
  id: 7,
  service: 'mattermost',
  authStrategy: 'sharedSecret',
  scope: 'org',
  orgId: 'org1',
  teamId: null,
  isActive: true,
  createdAt: new Date(),
  updatedAt: new Date(),
  serverBaseUrl: 'https://mattermost.example.com',
  sharedSecret: null
}

const schema = addResolversToSchema({
  schema: buildSchema(
    readFileSync(path.join(__dirname, '../graphql/public/schema.graphql'), 'utf8')
  ),
  resolvers: {
    AddIntegrationProviderPayload,
    IntegrationProviderOAuth1,
    IntegrationProviderOAuth2,
    IntegrationProviderSharedSecret,
    IntegrationProviderWebhook,
    Subscription: {
      organizationSubscription: {
        subscribe: async function* () {
          yield {
            organizationSubscription: {
              fieldName: 'AddIntegrationProviderPayload',
              AddIntegrationProviderPayload: {
                providerId: mattermostPluginProvider.id,
                orgId: 'org1'
              }
            }
          }
        }
      }
    }
  }
})

const dataLoader = {
  get: (name: string) => {
    if (name !== 'integrationProviders') throw new Error(`unexpected loader ${name}`)
    return {loadNonNull: async () => mattermostPluginProvider}
  }
}

test("an org member's open tab receives the Mattermost server an org admin pinned", async () => {
  const events = (await subscribe({
    schema,
    document: parse(`
      subscription {
        organizationSubscription {
          fieldName
          AddIntegrationProviderPayload {
            provider {
              __typename
              id
              orgId
              ... on IntegrationProviderWebhook { webhookUrl }
              ... on IntegrationProviderOAuth2 { serverBaseUrl clientId }
            }
          }
        }
      }
    `),
    contextValue: {dataLoader, authToken: {sub: 'member1', tms: []}}
  })) as AsyncGenerator<ExecutionResult>
  const {value: event} = await events.next()
  expect(event.errors).toBeUndefined()
  expect(event.data).toEqual({
    organizationSubscription: {
      fieldName: 'AddIntegrationProviderPayload',
      AddIntegrationProviderPayload: {
        provider: {
          __typename: 'IntegrationProviderSharedSecret',
          id: expect.any(String),
          orgId: 'org1'
        }
      }
    }
  })
})
