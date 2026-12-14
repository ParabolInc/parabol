jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))

import type {IntegrationMeta, NotifierService} from '../../../shared/integrations/IntegrationMeta'
import type {ClientIntegrationDefinition} from '../ClientIntegrationDefinition'
import {
  clientIntegrations,
  isTaskClientIntegration,
  notifierClientIntegrations,
  type RegisteredClientIntegration
} from '../registry'

type MutuallyAssignable<A, B> = [A] extends [B] ? ([B] extends [A] ? true : never) : never

const entries = Object.entries<ClientIntegrationDefinition>(clientIntegrations)

it('the client registry covers exactly the IntegrationMeta services', () => {
  const inSync: MutuallyAssignable<RegisteredClientIntegration, IntegrationMeta['service']> = true
  expect(inSync).toBe(true)
})

it('every registered integration ships its own settings-row logo asset', () => {
  const sources = entries.map(([, definition]) => definition.logo.src)
  sources.forEach((src) => expect(src).toBeTruthy())
  expect(new Set(sources).size).toBe(sources.length)
})

describe.each(entries)('%s conformance', (key, definition) => {
  it('matches its registry key and its shared IntegrationMeta', async () => {
    const metaModule = await import(`../../${key}/shared/${key}IntegrationMeta`)
    const meta: IntegrationMeta = metaModule[`${key}IntegrationMeta`]
    expect(definition.service).toBe(key)
    expect({
      service: definition.service,
      title: definition.title,
      description: definition.description
    }).toEqual(meta)
  })

  it('ships a scoping tab exactly when it is a task service', () => {
    expect(definition.capabilities.scoping !== undefined).toBe(
      isTaskClientIntegration(definition.service)
    )
  })

  it('ships a task card link exactly when it is a task service', () => {
    expect(definition.capabilities.taskLink !== undefined).toBe(
      isTaskClientIntegration(definition.service)
    )
  })
})

const NOTIFIER_SERVICES = Object.keys({
  slack: true,
  mattermost: true,
  msTeams: true
} satisfies Record<NotifierService, true>)

it('the chat tools are exactly the NotifierService integrations', () => {
  expect(notifierClientIntegrations.map(({service}) => service).sort()).toEqual(
    [...NOTIFIER_SERVICES].sort()
  )
})

describe.each(
  notifierClientIntegrations.map((definition) => [definition.service, definition] as const)
)('%s notifier conformance', (_key, definition) => {
  const {webhook, fetchChannels} = definition.capabilities.notify

  it('either signs in and lists its channels, or is a webhook with none to list', () => {
    expect(!!webhook).toBe(!fetchChannels)
  })

  it('says where to find a webhook’s URL when it is one', () => {
    if (!webhook) return
    expect(webhook.help).toBeTruthy()
  })
})
