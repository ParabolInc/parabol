import {
  defaultFieldResolver,
  GraphQLError,
  type GraphQLSchema,
  getNamedType,
  isObjectType
} from 'graphql'

// Resolvers pass `first` to a SQL LIMIT, which Postgres rejects when negative,
// so without this a negative `first` reaches the client as a server fault
export const rejectNegativeFirst = (schema: GraphQLSchema, nestedPrefixes: string[]) => {
  for (const type of Object.values(schema.getTypeMap())) {
    if (!isObjectType(type) || type.name.startsWith('__')) continue
    if (nestedPrefixes.some((prefix) => type.name.startsWith(prefix))) continue
    for (const field of Object.values(type.getFields())) {
      const firstArg = field.args.find(({name}) => name === 'first')
      if (!firstArg || getNamedType(firstArg.type).name !== 'Int') continue
      const originalResolver = field.resolve ?? defaultFieldResolver
      field.resolve = (source, args, context, info) => {
        if (args.first < 0) {
          throw new GraphQLError('first must not be negative', {
            extensions: {code: 'BAD_USER_INPUT'}
          })
        }
        return originalResolver(source, args, context, info)
      }
    }
  }
  return schema
}
