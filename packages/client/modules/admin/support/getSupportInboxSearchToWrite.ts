interface SupportInboxSearchState {
  searchInput: string
  debouncedSearch: string
  routeSearch: string
}

const getSupportInboxSearchToWrite = ({
  searchInput,
  debouncedSearch,
  routeSearch
}: SupportInboxSearchState): string | undefined | null => {
  if (debouncedSearch !== searchInput) return null
  const trimmedSearch = debouncedSearch.trim()
  if (trimmedSearch === routeSearch.trim()) return null
  return trimmedSearch || undefined
}

export default getSupportInboxSearchToWrite
