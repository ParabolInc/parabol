/*
  Lists the changes that break callers of the public GraphQL schema: node scripts/findBreakingSchemaChanges.mts [baseRef] [headRef]
  The refs default to what CI checks out for a pull request: HEAD^1, the base branch, and HEAD, the merge.
  Access tokens send validated queries and mutations but can't open subscriptions, so a change to a type no query or mutation reaches is allowed.
  Removing a deprecated field, argument or enum value, or a type only deprecated fields used, ends a deprecation, so it is allowed too.
  Both are listed. Exits 1 when any other change breaks callers
*/
import {execFileSync} from 'child_process'
import {
  type BreakingChange,
  BreakingChangeType,
  buildSchema,
  findBreakingChanges,
  type GraphQLNamedType,
  type GraphQLSchema,
  getNamedType,
  isEnumType,
  isInputObjectType,
  isInterfaceType,
  isObjectType,
  isUnionType
} from 'graphql'

const TYPE_DEFS_DIR = 'packages/server/graphql/public/typeDefs'
const [baseRef = 'HEAD^1', headRef = 'HEAD'] = process.argv.slice(2)

const OWNER_TYPE_PATTERNS = new Map<BreakingChangeType, RegExp>([
  [BreakingChangeType.TYPE_REMOVED, /^(\w+) was removed\.$/],
  [BreakingChangeType.TYPE_CHANGED_KIND, /^(\w+) changed from /],
  [BreakingChangeType.TYPE_REMOVED_FROM_UNION, / was removed from union type (\w+)\.$/],
  [BreakingChangeType.VALUE_REMOVED_FROM_ENUM, / was removed from enum type (\w+)\.$/],
  [BreakingChangeType.REQUIRED_INPUT_FIELD_ADDED, / on input type (\w+) was added\.$/],
  [BreakingChangeType.IMPLEMENTED_INTERFACE_REMOVED, /^(\w+) no longer implements /],
  [BreakingChangeType.FIELD_REMOVED, /^(\w+)\./],
  [BreakingChangeType.FIELD_CHANGED_KIND, /^(\w+)\./],
  [BreakingChangeType.ARG_REMOVED, /^(\w+)\./],
  [BreakingChangeType.ARG_CHANGED_KIND, /^(\w+)\./],
  [BreakingChangeType.REQUIRED_ARG_ADDED, / on (\w+)\.\w+ was added\.$/]
])

const readTypeDefs = (ref: string) => {
  const fileNames = execFileSync('git', ['ls-tree', '--name-only', `${ref}:${TYPE_DEFS_DIR}`], {
    encoding: 'utf8'
  })
    .split('\n')
    .filter((fileName) => fileName.endsWith('.graphql'))
  const batch = execFileSync('git', ['cat-file', '--batch'], {
    input: fileNames.map((fileName) => `${ref}:${TYPE_DEFS_DIR}/${fileName}`).join('\n'),
    maxBuffer: 1 << 28
  })
  const typeDefs: string[] = []
  let offset = 0
  while (offset < batch.length) {
    const headerEnd = batch.indexOf('\n', offset)
    const size = Number(batch.toString('utf8', offset, headerEnd).split(' ')[2])
    typeDefs.push(batch.toString('utf8', headerEnd + 1, headerEnd + 1 + size))
    offset = headerEnd + 1 + size + 1
  }
  return typeDefs.join('\n')
}

const buildPublicSchema = (ref: string) => buildSchema(readTypeDefs(ref), {assumeValidSDL: true})

const findTokenReachableTypeNames = (schema: GraphQLSchema) => {
  const reachableTypeNames = new Set<string>()
  const visit = (namedType: GraphQLNamedType) => {
    if (reachableTypeNames.has(namedType.name)) return
    reachableTypeNames.add(namedType.name)
    if (isObjectType(namedType) || isInterfaceType(namedType)) {
      namedType.getInterfaces().forEach(visit)
      if (isInterfaceType(namedType)) schema.getPossibleTypes(namedType).forEach(visit)
      for (const field of Object.values(namedType.getFields())) {
        visit(getNamedType(field.type))
        for (const arg of field.args) visit(getNamedType(arg.type))
      }
    } else if (isUnionType(namedType)) {
      namedType.getTypes().forEach(visit)
    } else if (isInputObjectType(namedType)) {
      for (const field of Object.values(namedType.getFields())) visit(getNamedType(field.type))
    }
  }
  for (const rootType of [schema.getQueryType(), schema.getMutationType()]) {
    if (rootType) visit(rootType)
  }
  return reachableTypeNames
}

const findTypeUses = (schema: GraphQLSchema) => {
  const usesByTypeName = new Map<string, {userName: string; isDeprecated: boolean}[]>()
  const addUse = (typeName: string, userName: string, isDeprecated: boolean) => {
    usesByTypeName.set(typeName, [
      ...(usesByTypeName.get(typeName) ?? []),
      {userName, isDeprecated}
    ])
  }
  for (const namedType of Object.values(schema.getTypeMap())) {
    if (namedType.name.startsWith('__')) continue
    if (isObjectType(namedType) || isInterfaceType(namedType)) {
      for (const implementedInterface of namedType.getInterfaces()) {
        addUse(implementedInterface.name, namedType.name, false)
      }
      for (const field of Object.values(namedType.getFields())) {
        const isFieldDeprecated = field.deprecationReason != null
        addUse(getNamedType(field.type).name, namedType.name, isFieldDeprecated)
        for (const arg of field.args) {
          const isArgDeprecated = isFieldDeprecated || arg.deprecationReason != null
          addUse(getNamedType(arg.type).name, namedType.name, isArgDeprecated)
        }
      }
    } else if (isInputObjectType(namedType)) {
      for (const field of Object.values(namedType.getFields())) {
        addUse(getNamedType(field.type).name, namedType.name, field.deprecationReason != null)
      }
    } else if (isUnionType(namedType)) {
      for (const memberType of namedType.getTypes()) addUse(memberType.name, namedType.name, false)
    }
  }
  return usesByTypeName
}

const baseSchema = buildPublicSchema(baseRef)
const breakingChanges = findBreakingChanges(baseSchema, buildPublicSchema(headRef))
const removedTypeNames = new Set(
  breakingChanges
    .filter(({type}) => type === BreakingChangeType.TYPE_REMOVED)
    .map(({description}) => description.replace(/ was removed\.$/, ''))
)
const tokenReachableTypeNames = findTokenReachableTypeNames(baseSchema)
const typeUsesByName = findTypeUses(baseSchema)

const isOutOfTokenReach = ({type, description}: BreakingChange) => {
  const pattern = OWNER_TYPE_PATTERNS.get(type)
  const ownerTypeName = pattern ? description.match(pattern)?.[1] : undefined
  return !!ownerTypeName && !tokenReachableTypeNames.has(ownerTypeName)
}

const isRemovedAfterDeprecatedUses = (typeName: string) =>
  (typeUsesByName.get(typeName) ?? []).every(
    ({userName, isDeprecated}) =>
      isDeprecated || removedTypeNames.has(userName) || !tokenReachableTypeNames.has(userName)
  )

const endsDeprecation = ({type, description}: BreakingChange) => {
  if (type === BreakingChangeType.TYPE_REMOVED) {
    return isRemovedAfterDeprecatedUses(description.replace(/ was removed\.$/, ''))
  }
  if (type === BreakingChangeType.TYPE_REMOVED_FROM_UNION) {
    const [, memberName] = description.match(/^(\w+) was removed from union type \w+\.$/) ?? []
    return (
      !!memberName && removedTypeNames.has(memberName) && isRemovedAfterDeprecatedUses(memberName)
    )
  }
  if (type === BreakingChangeType.VALUE_REMOVED_FROM_ENUM) {
    const [, valueName, enumName] =
      description.match(/^(\w+) was removed from enum type (\w+)\.$/) ?? []
    const enumType = enumName ? baseSchema.getType(enumName) : undefined
    return isEnumType(enumType) && enumType.getValue(valueName!)?.deprecationReason != null
  }
  if (type === BreakingChangeType.FIELD_REMOVED || type === BreakingChangeType.ARG_REMOVED) {
    const [, typeName, fieldName, argName] =
      description.match(/^(\w+)\.(\w+)(?: arg (\w+))? was removed\.$/) ?? []
    const fieldOwner = typeName ? baseSchema.getType(typeName) : undefined
    if (
      !isObjectType(fieldOwner) &&
      !isInterfaceType(fieldOwner) &&
      !isInputObjectType(fieldOwner)
    ) {
      return false
    }
    const field = fieldOwner.getFields()[fieldName!]
    if (!field) return false
    if (field.deprecationReason != null) return true
    if (!argName || !('args' in field)) return false
    return field.args.find(({name}) => name === argName)?.deprecationReason != null
  }
  return false
}

const isInActions = process.env.GITHUB_ACTIONS === 'true'
const callerBreakingChanges: BreakingChange[] = []
for (const change of breakingChanges) {
  if (isOutOfTokenReach(change)) {
    console.log(`No query or mutation reaches it: ${change.description}`)
  } else if (endsDeprecation(change)) {
    console.log(`Ends a deprecation: ${change.description}`)
  } else {
    callerBreakingChanges.push(change)
  }
}
for (const {description} of callerBreakingChanges) {
  console.log(
    isInActions
      ? `::error title=Breaking schema change::${description}`
      : `Breaks callers: ${description}`
  )
}
if (callerBreakingChanges.length > 0) {
  console.log(
    `${callerBreakingChanges.length} change(s) break public API callers. Deprecate a field with a deletionDate before removing it, so callers get notice`
  )
  process.exitCode = 1
} else {
  console.log(`No change breaks public API callers (${baseRef}...${headRef})`)
}
