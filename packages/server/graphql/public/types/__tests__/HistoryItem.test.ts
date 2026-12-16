import fs from 'fs'
import {type GraphQLResolveInfo, Kind, parse} from 'graphql'
import path from 'path'
import type {GQLContext} from '../../../graphql'
import HistoryItem, {type HistoryItemSource, NOTIFICATION_TYPENAMES} from '../HistoryItem'

const MASTER_INTERFACES: Record<string, string[]> = {
  NotificationMeetingStageTimeLimitEnd: ['Notification', 'TeamNotification'],
  NotificationTeamInvitation: ['Notification', 'TeamNotification'],
  NotifyDiscussionMentioned: ['Notification'],
  NotifyKickedOut: ['Notification'],
  NotifyMentioned: ['Notification'],
  NotifyPageAccessGranted: ['Notification'],
  NotifyPageAccessRequested: ['Notification'],
  NotifyPaymentRejected: ['Notification'],
  NotifyPromoteToOrgLeader: ['Notification'],
  NotifyPromptToJoinOrg: ['Notification'],
  NotifyRequestToJoinOrg: ['Notification'],
  NotifyResponseMentioned: ['Notification'],
  NotifyResponseReplied: ['Notification'],
  NotifyTaskInvolves: ['Notification', 'TeamNotification'],
  NotifyTeamArchived: ['Notification'],
  NotifyTeamHealthResponseDue: ['Notification'],
  NotifyTeamsLimitExceeded: ['Notification'],
  NotifyTeamsLimitReminder: ['Notification']
}

const typeDefsDir = path.join(__dirname, '../../typeDefs')

const definitions = fs
  .readdirSync(typeDefsDir)
  .filter((fileName) => fileName.endsWith('.graphql'))
  .flatMap(
    (fileName) => parse(fs.readFileSync(path.join(typeDefsDir, fileName), 'utf8')).definitions
  )

const interfaceNamesOf = (kind: Kind.OBJECT_TYPE_DEFINITION | Kind.INTERFACE_TYPE_DEFINITION) => {
  const namesByType = new Map<string, string[]>()
  definitions.forEach((definition) => {
    if (definition.kind !== kind) return
    namesByType.set(
      definition.name.value,
      (definition.interfaces ?? []).map((implementedInterface) => implementedInterface.name.value)
    )
  })
  return namesByType
}

const objectInterfaces = interfaceNamesOf(Kind.OBJECT_TYPE_DEFINITION)
const interfaceInterfaces = interfaceNamesOf(Kind.INTERFACE_TYPE_DEFINITION)

const implementersOf = (interfaceName: string) =>
  [...objectInterfaces].filter(([, names]) => names.includes(interfaceName)).map(([name]) => name)

const interfacesOf = (typename: string) => objectInterfaces.get(typename) ?? []

const interfaceInterfacesOf = (interfaceName: string) => interfaceInterfaces.get(interfaceName)

const resolve = async (item: object) => {
  const resolver = HistoryItem.__resolveType
  if (typeof resolver !== 'function') throw new Error('resolver must be a function')
  return resolver(
    item as unknown as HistoryItemSource,
    {} as unknown as GQLContext,
    {} as GraphQLResolveInfo
  )
}

type IsTypeOf = (
  source: object,
  context: GQLContext,
  info: GraphQLResolveInfo
) => boolean | Promise<boolean>

const isTypeOf = async (typename: string, row: object) => {
  const {default: resolvers}: {default: {__isTypeOf?: IsTypeOf}} = await import(`../${typename}`)
  if (!resolvers.__isTypeOf) throw new Error(`${typename} has no __isTypeOf`)
  return resolvers.__isTypeOf(row, {} as unknown as GQLContext, {} as GraphQLResolveInfo)
}

test.each(implementersOf('Notification'))(
  '%s is reached from its notification type and is a HistoryItem',
  async (typename) => {
    const [type] =
      Object.entries(NOTIFICATION_TYPENAMES).find(([, name]) => name === typename) ?? []
    expect(type).toBeDefined()
    expect(await resolve({type, status: 'UNREAD', historySource: 'notification'})).toBe(typename)
    expect(await isTypeOf(typename, {type})).toBe(true)
    expect(interfacesOf(typename)).toEqual(
      expect.arrayContaining([...(MASTER_INTERFACES[typename] ?? ['Notification']), 'HistoryItem'])
    )
  }
)

test.each([
  'createdTeam',
  'joinedParabol',
  'retroComplete',
  'actionComplete',
  'POKER_COMPLETE',
  'TEAM_PROMPT_COMPLETE',
  'TEAM_HEALTH_COMPLETE'
])('a %s timeline event resolves to a TimelineEvent that is a HistoryItem', async (type) => {
  const typename = await resolve({type, isActive: true, historySource: 'timeline'})
  expect(typename).toBeDefined()
  expect(interfacesOf(typename as string)).toEqual(
    expect.arrayContaining(['TimelineEvent', 'HistoryItem'])
  )
})

test('both interfaces implement HistoryItem', () => {
  expect(interfaceInterfacesOf('Notification')).toEqual(['HistoryItem'])
  expect(interfaceInterfacesOf('TimelineEvent')).toEqual(['HistoryItem'])
})

test("a What's new history row resolves to WhatsNewEntry, a HistoryItem", async () => {
  expect(await resolve({id: 'historyItemEntry', readAt: null, historySource: 'whatsNew'})).toBe(
    'WhatsNewEntry'
  )
  expect(interfacesOf('WhatsNewEntry')).toEqual(['HistoryItem'])
})
