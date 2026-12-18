import {getInMemoryDataLoader} from '../../dataloader/getInMemoryDataLoader'
import {getRedisDataLoader} from '../../dataloader/getRedisDataLoader'
import {Logger} from '../../utils/Logger'
import getDataLoader from '../getDataLoader'

jest.mock('../../dataloader/getInMemoryDataLoader', () => ({getInMemoryDataLoader: jest.fn()}))
jest.mock('../../dataloader/getRedisDataLoader', () => ({getRedisDataLoader: jest.fn()}))

test("an event read after its mutation's dataloader expired reads fresh data and logs a warning, not an error", async () => {
  jest.mocked(getInMemoryDataLoader).mockReturnValue(undefined)
  jest.mocked(getRedisDataLoader).mockResolvedValue(undefined)
  const warn = jest.spyOn(Logger, 'warn').mockImplementation(() => {})
  const error = jest.spyOn(Logger, 'error').mockImplementation(() => {})

  const dataLoader = await getDataLoader('43:1:2gkQ')

  expect(dataLoader.get).toBeInstanceOf(Function)
  expect(warn).toHaveBeenCalledWith('DataLoader not found in memory or Redis: 43:1:2gkQ')
  expect(error).not.toHaveBeenCalled()
})
