import {type GraphQLSchema, getDirectiveValues, Kind, type OperationDefinitionNode} from 'graphql'

// an older client numbers its operations from 1 on every page load, so only a UUID names a single mutation
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const isRememberedMutation = (
  schema: GraphQLSchema,
  operation: OperationDefinitionNode | null | undefined,
  operationId: string
) => {
  if (operation?.operation !== 'mutation' || !UUID_REGEX.test(operationId)) return false
  const presenceDirective = schema.getDirective('presence')
  const mutationFields = schema.getMutationType()?.getFields()
  const isPresenceOnly = operation.selectionSet.selections.every((selection) => {
    if (selection.kind !== Kind.FIELD) return false
    const fieldNode = mutationFields?.[selection.name.value]?.astNode
    return !!(presenceDirective && fieldNode && getDirectiveValues(presenceDirective, fieldNode))
  })
  return !isPresenceOnly
}

export default isRememberedMutation
