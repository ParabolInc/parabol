import {
  defaultFieldResolver,
  type GraphQLSchema,
  getNullableType,
  isObjectType,
  isScalarType
} from 'graphql'
import {parsePositiveInt} from './types/PositiveInt'

// A persisted operation skips validation, so an old one that declares `$first: Int!` hands its variable
// to a PositiveInt argument without the scalar ever parsing it
export const enforcePositiveIntArgs = (schema: GraphQLSchema) => {
  for (const type of Object.values(schema.getTypeMap())) {
    if (!isObjectType(type) || type.name.startsWith('__')) continue
    for (const field of Object.values(type.getFields())) {
      const positiveIntArgNames = field.args
        .filter((arg) => {
          const argType = getNullableType(arg.type)
          return isScalarType(argType) && argType.name === 'PositiveInt'
        })
        .map((arg) => arg.name)
      if (positiveIntArgNames.length === 0) continue
      const originalResolver = field.resolve ?? defaultFieldResolver
      field.resolve = (source, args, context, info) => {
        for (const argName of positiveIntArgNames) {
          if (args[argName] != null) parsePositiveInt(args[argName], argName)
        }
        return originalResolver(source, args, context, info)
      }
    }
  }
  return schema
}
