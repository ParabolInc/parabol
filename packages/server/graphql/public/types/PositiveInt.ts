import {GraphQLError} from 'graphql'
import {Kind} from 'graphql/language'
import type {PositiveIntScalarConfig} from '../resolverTypes'

const MAX_INT = 2_147_483_647

export const parsePositiveInt = (value: unknown, name = 'PositiveInt') => {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > MAX_INT) {
    throw new GraphQLError(`${name} must be a whole number from 1 to ${MAX_INT}`, {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
  return value
}

const PositiveInt: PositiveIntScalarConfig = {
  name: 'PositiveInt',
  serialize: (value) => parsePositiveInt(value),
  parseValue: (value) => parsePositiveInt(value),
  parseLiteral: (ast) => {
    if (ast.kind !== Kind.INT) {
      throw new GraphQLError(`PositiveInt must be a whole number, not a ${ast.kind}`, {
        extensions: {code: 'BAD_USER_INPUT'}
      })
    }
    return parsePositiveInt(Number(ast.value))
  }
}

export default PositiveInt
