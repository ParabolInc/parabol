import {GraphQLError} from 'graphql'
import {Logger} from '../Logger'
import logError from '../logError'

const warn = jest.spyOn(Logger, 'warn').mockImplementation(() => {})
const error = jest.spyOn(Logger, 'error').mockImplementation(() => {})

beforeEach(() => {
  warn.mockClear()
  error.mockClear()
})

test('an error the app expects, like an integration not answering, is a warning', async () => {
  const timeout = new GraphQLError('The operation was aborted', {
    extensions: {code: 'SERVICE_UNAVAILABLE'}
  })
  await logError(timeout, {userId: 'user1'})
  expect(warn).toHaveBeenCalledWith(timeout, expect.objectContaining({userId: 'user1'}))
  expect(error).not.toHaveBeenCalled()
})

test('any other error is an error', async () => {
  const bug = new Error('Cannot read properties of undefined')
  await logError(bug, {userId: 'user1'})
  expect(error).toHaveBeenCalledWith(bug, expect.objectContaining({userId: 'user1'}))
  expect(warn).not.toHaveBeenCalled()
})
