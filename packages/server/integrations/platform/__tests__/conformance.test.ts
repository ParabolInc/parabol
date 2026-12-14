jest.mock('../../../graphql/public/rootSchema', () => ({
  __esModule: true,
  githubRequest: jest.fn(),
  gitlabRequest: jest.fn(),
  linearRequest: jest.fn(),
  default: {}
}))

import fs from 'fs'
import {type EnumTypeDefinitionNode, Kind, parse} from 'graphql'
import type {
  IntegrationMeta,
  NotifierService
} from 'parabol-client/shared/integrations/IntegrationMeta'
import type {TaskServiceEnum as StoredTaskService} from 'parabol-client/shared/types/TaskIntegration'
import path from 'path'
import type {
  IntegrationProviderServiceEnum,
  TaskServiceEnum
} from '../../../graphql/public/resolverTypes'
import {TYPENAME_BY_SERVICE} from '../../../graphql/public/types/IntegrationService'
import notificationEventWays, {type ChatService} from '../../../notifications/notificationEventWays'
import type {IntegrationAuth} from '../../../postgres/types'
import type {TIntegrationProvider} from '../../../postgres/types/IntegrationProvider'
import createOAuth2Manager from '../createOAuth2Manager'
import {NotifierIntegrationDefinition} from '../NotifierIntegrationDefinition'
import {isNotifierService} from '../notifierRegistry'
import {type ServerIntegrations, serverIntegrations} from '../registry'
import {
  type IntegrationCapabilityKey,
  type IntegrationCtx,
  type RepoAccessCapability,
  type RepoListCapability,
  ServerIntegrationDefinition
} from '../ServerIntegrationDefinition'

type MutuallyAssignable<A, B> = [A] extends [B] ? ([B] extends [A] ? true : never) : never
type GrantsWhatItLists<Definition> = Definition extends {
  capabilities: {
    repoAccess: RepoAccessCapability<infer Granted>
    repoList: RepoListCapability<infer Listed>
  }
}
  ? [Granted] extends [Listed]
    ? [Listed] extends [Granted]
      ? true
      : false
    : false
  : true

const enumValues = (enumName: string) => {
  const file = path.join(__dirname, `../../../graphql/public/typeDefs/${enumName}.graphql`)
  const definition = parse(fs.readFileSync(file, 'utf8')).definitions.find(
    (node): node is EnumTypeDefinitionNode =>
      node.kind === Kind.ENUM_TYPE_DEFINITION && node.name.value === enumName
  )
  if (!definition?.values) throw new Error(`No ${enumName} in the SDL`)
  return definition.values.map(({name}) => name.value)
}

const TASK_SERVICES = enumValues('TaskServiceEnum').filter((service) => service !== 'PARABOL')
const TASK_CAPABILITIES: IntegrationCapabilityKey[] = [
  'issueCreate',
  'issueRead',
  'issueSearch',
  'repoList',
  'estimatePush'
]
const MALFORMED_HASHES = ['', 'x', ':::', '{}']

const entries = Object.entries<ServerIntegrationDefinition>(serverIntegrations)
const taskEntries = entries.filter(([key]) => TASK_SERVICES.includes(key))
const oauth2Entries = entries.filter(([, definition]) => definition.authStrategy === 'oauth2')
const readEntries = entries.filter(([, definition]) => definition.capabilities.issueRead)
const searchEntries = entries.filter(([, definition]) => definition.capabilities.issueSearch)
const pushEntries = entries.filter(([, definition]) => definition.capabilities.estimatePush)
const listEntries = entries.filter(([, definition]) => definition.capabilities.issueList)
const notifyEntries = entries.filter(([, definition]) => definition.capabilities.notify)

it('the SDL TaskServiceEnum and the services a Task row stores stay in sync', () => {
  const inSync: MutuallyAssignable<TaskServiceEnum, StoredTaskService> = true
  expect(inSync).toBe(true)
})

it('a repoAccess service grants access to the same repos it lists', () => {
  const sameRepos: false extends GrantsWhatItLists<ServerIntegrations[keyof ServerIntegrations]>
    ? never
    : true = true
  expect(sameRepos).toBe(true)
})

it('every IntegrationMeta service is an IntegrationProviderServiceEnum value', () => {
  const isProviderService: [IntegrationMeta['service']] extends [IntegrationProviderServiceEnum]
    ? true
    : never = true
  expect(isProviderService).toBe(true)
})

describe.each(entries)('%s conformance', (key, definition) => {
  it('matches its registry key and its shared IntegrationMeta', async () => {
    const metaModule = await import(
      `parabol-client/integrations/${key}/shared/${key}IntegrationMeta`
    )
    const meta: IntegrationMeta = metaModule[`${key}IntegrationMeta`]
    expect(definition.service).toBe(key)
    expect({service: definition.service, title: definition.title}).toEqual({
      service: meta.service,
      title: meta.title
    })
  })

  it('exposes resolveAuth as a function of arity 1', () => {
    expect(definition.resolveAuth.length).toBe(1)
  })

  it('declares only IntegrationCapabilityEnum capabilities', () => {
    const known = enumValues('IntegrationCapabilityEnum')
    definition.getCapabilityKeys().forEach((capability) => expect(known).toContain(capability))
  })
})

it.each(taskEntries)('%s: a task service implements every task capability', (_key, definition) => {
  expect(definition.getCapabilityKeys()).toEqual(expect.arrayContaining(TASK_CAPABILITIES))
})

it.each(oauth2Entries)(
  '%s: an OAuth2 service has a token manager or resolves its own auth',
  (_key, definition) => {
    const resolvesItsOwnAuth =
      definition.resolveAuth !== ServerIntegrationDefinition.prototype.resolveAuth
    const provider = {
      authStrategy: 'oauth2',
      service: definition.service,
      clientId: 'client',
      clientSecret: 'secret',
      serverBaseUrl: 'https://example.com',
      isActive: true
    } as TIntegrationProvider
    expect(resolvesItsOwnAuth || createOAuth2Manager(provider) !== null).toBe(true)
  }
)

it.each(readEntries)('%s: parseIntegrationHash rejects a malformed hash', (_key, definition) => {
  MALFORMED_HASHES.forEach((hash) => {
    expect(definition.capabilities.issueRead?.parseIntegrationHash(hash)).toBeNull()
  })
})

it.each(searchEntries)('%s: buildQuery answers an empty search', (_key, definition) => {
  expect(() => definition.capabilities.issueSearch?.buildQuery('', {})).not.toThrow()
})

it.each(searchEntries)('%s: buildQuery rejects meta it does not know', (_key, definition) => {
  const query = definition.capabilities.issueSearch?.buildQuery('bugs', {unknownMetaKey: 1})
  expect(query).toBeInstanceOf(Error)
  expect(query).toMatchObject({message: expect.stringContaining('unknownMetaKey')})
})

it.each(pushEntries)('%s: can push an estimate as a comment', (_key, definition) => {
  expect(definition.capabilities.estimatePush?.targets).toContain('comment')
})

it.each(listEntries)('%s: an issueList service is a ServiceEnum source', (key) => {
  expect(enumValues('ServiceEnum')).toContain(key)
})

it('the chat tools are exactly the ways a notification reaches a chat tool', () => {
  const inSync: MutuallyAssignable<NotifierService, ChatService> = true
  expect(inSync).toBe(true)
  expect(notifyEntries.map(([key]) => key).sort()).toEqual(
    entries
      .map(([key]) => key)
      .filter(isNotifierService)
      .sort()
  )
})

describe.each(notifyEntries)('%s notifier conformance', (key, definition) => {
  const {notify} = definition.capabilities
  const login = {service: key, accountName: null, meta: null} as IntegrationAuth

  it('is a NotifierIntegrationDefinition, so the login a member uses on a team is their channel’s', () => {
    expect(definition).toBeInstanceOf(NotifierIntegrationDefinition)
  })

  it('names a connection even when its provider is gone', () => {
    expect(notify?.getConnectionName(login, null)).toBeTruthy()
  })

  it('can be chosen for at least one event', () => {
    const deliverableWays = Object.values(notificationEventWays).flatMap(
      (eventWays): readonly string[] => eventWays.deliverableWays
    )
    expect(deliverableWays).toContain(key)
    expect(enumValues('NotificationWayEnum')).toContain(key)
  })

  it('messages a person only when it knows the channel that reaches them alone', () => {
    expect(!!notify?.sendNotificationToUser).toBe(!!notify?.getDirectChannelId)
  })

  it('a webhook has no channel to choose and nobody to message', () => {
    if (definition.authStrategy !== 'webhook') return
    expect(notify?.getFirstChannelId).toBeUndefined()
    expect(notify?.getDirectChannelId).toBeUndefined()
  })

  it('a webhook offers no global provider, which could only be a server plugin’s shared secret', async () => {
    if (definition.authStrategy !== 'webhook') return
    const sharedSecretProvider = {service: key, authStrategy: 'sharedSecret', scope: 'global'}
    const dataLoader = {get: () => ({load: async () => [sharedSecretProvider]})}
    const ctx = {dataLoader, teamId: 'team1', userId: 'user1'} as unknown as IntegrationCtx
    expect(await definition.getGlobalProvider(ctx)).toBeNull()
  })

  it('has a GraphQL type that tells a team’s members where it posts', () => {
    const typename = TYPENAME_BY_SERVICE[definition.service]
    const typeDef = fs.readFileSync(
      path.join(__dirname, `../../../graphql/public/typeDefs/${typename}.graphql`),
      'utf8'
    )
    expect(typeDef).toContain(
      `type ${typename} implements IntegrationService & NotifierIntegrationService`
    )
  })
})
