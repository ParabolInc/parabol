interface SearchQueryState {
  searchInput: string
  debouncedSearch: string
  routeSearch: string
}

const getSearchQueryToWrite = ({
  searchInput,
  debouncedSearch,
  routeSearch
}: SearchQueryState): string | undefined | null => {
  if (debouncedSearch !== searchInput) return null
  const trimmedSearch = debouncedSearch.trim()
  if (trimmedSearch === routeSearch.trim()) return null
  return trimmedSearch || undefined
}

export default getSearchQueryToWrite
