import {buildSchema, getOperationAST, parse} from 'graphql'
import isRememberedMutation from '../isRememberedMutation'

const schema = buildSchema(`
  directive @presence on FIELD_DEFINITION
  type Query {
    viewer: String
  }
  type Mutation {
    updateDragLocation: Boolean @presence
    editReflection: Boolean @presence
    addComment: Boolean
  }
`)

const UUID = '9b2f1c7e-4a3d-4e8b-9f10-2c5d6e7f8a9b'

const isRemembered = (document: string, operationId = UUID) =>
  isRememberedMutation(schema, getOperationAST(parse(document)), operationId)

test('a mutation sent with a UUID is remembered', () => {
  expect(isRemembered('mutation { addComment }')).toBe(true)
})

test('a mutation that only reports presence is not remembered', () => {
  expect(isRemembered('mutation { updateDragLocation }')).toBe(false)
  expect(isRemembered('mutation { updateDragLocation editReflection }')).toBe(false)
})

test('a mutation that reports presence and changes something is remembered', () => {
  expect(isRemembered('mutation { updateDragLocation addComment }')).toBe(true)
})

test('an id an older client numbered is not remembered', () => {
  expect(isRemembered('mutation { addComment }', '3')).toBe(false)
})

test('a query is not remembered', () => {
  expect(isRemembered('query { viewer }')).toBe(false)
})
