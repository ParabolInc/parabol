export const HISTORY_STATUS_TEXT = {
  loading: 'Loading…',
  noMatch: 'Nothing in History matches',
  noSupportThreads: 'No conversations with Parabol Support yet'
} as const

interface Input {
  isEmpty: boolean
  isFiltered: boolean
  isSupportScope: boolean
  isScopeLoaded: boolean
  isDoneLooking: boolean
}

const getHistoryStatus = (input: Input) => {
  const {isEmpty, isFiltered, isSupportScope, isScopeLoaded, isDoneLooking} = input
  if (!isEmpty || !isFiltered) return null
  if (!isScopeLoaded || !isDoneLooking) return 'loading'
  return isSupportScope ? 'noSupportThreads' : 'noMatch'
}

export default getHistoryStatus
