export const HISTORY_STATUS_TEXT = {
  loading: 'Loading…',
  noMatch: 'Nothing in History matches'
} as const

interface Input {
  isEmpty: boolean
  isFiltered: boolean
  isScopeLoaded: boolean
  isDoneLooking: boolean
}

const getHistoryStatus = ({isEmpty, isFiltered, isScopeLoaded, isDoneLooking}: Input) => {
  if (!isEmpty || !isFiltered) return null
  return isScopeLoaded && isDoneLooking ? 'noMatch' : 'loading'
}

export default getHistoryStatus
