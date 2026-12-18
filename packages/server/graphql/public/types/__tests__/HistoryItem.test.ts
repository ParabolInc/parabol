import fs from 'fs'
import {type GraphQLResolveInfo, Kind, parse} from 'graphql'
import path from 'path'
import type {GQLContext} from '../../../graphql'
import HistoryItem, {type HistoryItemSource, NOTIFICATION_TYPENAMES} from '../HistoryItem'

const typeDefsDir = path.join(__dirname, '../../typeDefs')

const definitions = fs
  .readdirSync(typeDefsDir)
  .filter((fileName) => fileName.endsWith('.graphql'))
  .flatMap(
    (fileName) => parse(fs.readFileSync(path.join(typeDefsDir, fileName), 'utf8')).definitions
  )

const objectInterfaces = new Map<string, string[]>()
definitions.forEach((definition) => {
  if (definition.kind !== Kind.OBJECT_TYPE_DEFINITION) return
  objectInterfaces.set(
    definition.name.value,
    (definition.interfaces ?? []).map((implementedInterface) => implementedInterface.name.value)
  )
})

const implementersOf = (interfaceName: string) =>
  [...objectInterfaces].filter(([, names]) => names.includes(interfaceName)).map(([name]) => name)

const interfacesOf = (typename: string) => objectInterfaces.get(typename) ?? []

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
    expect(interfacesOf(typename)).toEqual(expect.arrayContaining(['Notification', 'HistoryItem']))
  }
)
