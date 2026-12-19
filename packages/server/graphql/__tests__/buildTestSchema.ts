import {readdirSync, readFileSync} from 'node:fs'
import path from 'node:path'
import {addResolversToSchema} from '@graphql-tools/schema'
import {buildSchema, type GraphQLSchema} from 'graphql'
import composeResolvers from '../composeResolvers'
import permissions from '../public/permissions'

const typeDefsDir = path.join(__dirname, '../public/typeDefs')

/** The public schema from its typeDefs, which unlike the generated schema.graphql exist before a build, with these resolvers behind the real permissions */
const buildTestSchema = (resolvers: Record<string, object>): GraphQLSchema => {
  const typeDefsSdl = readdirSync(typeDefsDir)
    .filter((fileName) => fileName.endsWith('.graphql') && !fileName.startsWith('_x'))
    .map((fileName) => readFileSync(path.join(typeDefsDir, fileName), 'utf8'))
    .join('\n')
  // Skips the _x stubs that only nestGraphQLEndpoints fills in; assumeValidSDL accepts the deletionDate that importTypeDefs strips from @deprecated
  const typeDefs = buildSchema(typeDefsSdl, {assumeValidSDL: true})
  return addResolversToSchema({
    schema: typeDefs,
    resolvers: composeResolvers(resolvers, permissions, typeDefs),
    inheritResolversFromInterfaces: true
  })
}

export default buildTestSchema
