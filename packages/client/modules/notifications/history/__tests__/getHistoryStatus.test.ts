import getHistoryStatus, {HISTORY_STATUS_TEXT} from '../getHistoryStatus'

const filteredAndEmpty = {
  isEmpty: true,
  isFiltered: true,
  isSupportScope: false,
  isScopeLoaded: true,
  isDoneLooking: true
}

test('an empty filtered list that is done looking, with its scope loaded, matches nothing', () => {
  expect(getHistoryStatus(filteredAndEmpty)).toBe('noMatch')
})

test('an empty filtered list still looking is loading', () => {
  expect(getHistoryStatus({...filteredAndEmpty, isDoneLooking: false})).toBe('loading')
})

test('an empty filtered list whose scope has not loaded is loading, even if it looks done', () => {
  expect(getHistoryStatus({...filteredAndEmpty, isScopeLoaded: false})).toBe('loading')
})

test('rows, or no filter, have no status', () => {
  expect(getHistoryStatus({...filteredAndEmpty, isEmpty: false})).toBeNull()
  expect(getHistoryStatus({...filteredAndEmpty, isEmpty: false, isScopeLoaded: false})).toBeNull()
  expect(getHistoryStatus({...filteredAndEmpty, isFiltered: false})).toBeNull()
})

test('an empty Support list that is done looking has no support conversations', () => {
  expect(getHistoryStatus({...filteredAndEmpty, isSupportScope: true})).toBe('noSupportThreads')
  expect(getHistoryStatus({...filteredAndEmpty, isSupportScope: true, isDoneLooking: false})).toBe(
    'loading'
  )
})

test('the statuses have their own text', () => {
  expect(HISTORY_STATUS_TEXT).toEqual({
    loading: 'Loading…',
    noMatch: 'Nothing in History matches',
    noSupportThreads: 'No conversations with Parabol Support yet'
  })
})
