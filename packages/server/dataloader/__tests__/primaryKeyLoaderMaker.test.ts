import TeamNotificationSettingsId from '../../../client/shared/gqlIds/TeamNotificationSettingsId'
import {primaryKeyLoaderMaker} from '../primaryKeyLoaderMaker'
import type RootDataLoader from '../RootDataLoader'

const readRows = jest.fn(async (ids: readonly number[]) => ids.map((id) => ({id, events: []})))
const makeLoader = () =>
  primaryKeyLoaderMaker(readRows)({dataLoaderOptions: {}} as unknown as RootDataLoader)

beforeEach(() => {
  readRows.mockClear()
})

test('an id parsed from a malformed GraphQL id finds nothing without reaching the database', async () => {
  const malformedId = TeamNotificationSettingsId.split('probe')
  expect(await makeLoader().load(malformedId)).toBeUndefined()
  expect(readRows).not.toHaveBeenCalled()
})

test('a malformed id batched with real ids leaves the real ids to the database', async () => {
  const loader = makeLoader()
  const [storedRow, malformedIdRow] = await Promise.all([loader.load(7), loader.load(Number.NaN)])
  expect(storedRow).toEqual({id: 7, events: []})
  expect(malformedIdRow).toBeUndefined()
  expect(readRows).toHaveBeenCalledWith([7])
})
