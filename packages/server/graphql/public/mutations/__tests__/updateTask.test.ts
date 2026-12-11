import {GraphQLError, type GraphQLResolveInfo} from 'graphql'
import type {GQLContext} from '../../../graphql'
import updateTask from '../updateTask'

jest.mock('../../../../postgres/getKysely', () => {
  const executeTakeFirst = jest.fn()
  const kysely = {
    updateTable: () => ({set: () => ({where: () => ({executeTakeFirst})})})
  }
  return {__esModule: true, default: () => kysely, executeTakeFirst}
})
jest.mock('../createTask', () => ({validateTaskUserIsTeamMember: async () => undefined}))
jest.mock('../../../mutations/helpers/getUsersToIgnore', () => ({
  __esModule: true,
  default: jest.fn()
}))

const {executeTakeFirst: executeTaskUpdate} = jest.requireMock(
  '../../../../postgres/getKysely'
) as {executeTakeFirst: jest.Mock}

const viewerId = 'user1'
const task = {id: 'task1', teamId: 'team1', userId: viewerId, tags: [], integration: null}
const recordsByLoader: Record<string, unknown> = {
  tasks: task,
  users: {id: viewerId},
  teamMembersByTeamId: []
}
const dataLoader = {
  share: () => 'operation1',
  clearAll: () => {},
  get: (loaderName: string) => ({
    load: async () => recordsByLoader[loaderName],
    loadNonNull: async () => recordsByLoader[loaderName]
  })
}
const context = {
  authToken: {sub: viewerId, tms: [task.teamId]},
  dataLoader,
  socketId: 'socket1'
} as unknown as GQLContext
const resolve = updateTask
if (typeof resolve !== 'function') throw new Error('resolver must be a function')

test('a task deleted after it was read is not found, not a crash', async () => {
  executeTaskUpdate.mockResolvedValue({numUpdatedRows: BigInt(0)})
  const updating = resolve(
    {},
    {updatedTask: {id: task.id, status: 'done'}},
    context,
    {} as GraphQLResolveInfo
  )
  await expect(updating).rejects.toThrow(GraphQLError)
  await expect(updating).rejects.toMatchObject({
    message: 'Task not found',
    extensions: {code: 'NOT_FOUND'}
  })
})
