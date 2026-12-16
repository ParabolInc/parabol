import getKysely from 'parabol-server/postgres/getKysely'
import {Logger} from 'parabol-server/utils/Logger'
import {resetStalledJobs} from '../resetStalledJobs'

jest.mock('parabol-server/postgres/getKysely', () => ({__esModule: true, default: jest.fn()}))
jest.mock('parabol-server/utils/getRedis', () => ({__esModule: true, default: jest.fn()}))
jest.mock('../getEmbedderJobPriority', () => ({FAILED_JOB_PENALTY: 1000}))

test('a sweep that finds Postgres restarting is logged instead of rejecting, which would exit the embedder', async () => {
  const setIntervalSpy = jest
    .spyOn(global, 'setInterval')
    .mockImplementation(() => ({unref: () => {}}) as unknown as NodeJS.Timeout)
  const logError = jest.spyOn(Logger, 'error').mockImplementation(() => {})
  const postgresRestarting = new Error('the database system is shutting down')
  const query = {
    set: () => query,
    where: () => query,
    returning: () => query,
    execute: () => Promise.reject(postgresRestarting)
  }
  jest
    .mocked(getKysely)
    .mockReturnValue({updateTable: () => query} as unknown as ReturnType<typeof getKysely>)

  resetStalledJobs()
  const [sweep] = setIntervalSpy.mock.calls[0]!
  await expect(Promise.resolve(sweep())).resolves.toBeUndefined()
  await new Promise((resolve) => setImmediate(resolve))

  expect(logError).toHaveBeenCalledWith(
    'Could not requeue stalled embedder jobs',
    postgresRestarting
  )
  setIntervalSpy.mockRestore()
})
