export type SupportInboxFilter = 'open' | 'waitingOnUs' | 'resolved'

export const SUPPORT_INBOX_PAGE_SIZE = 25

const FILTERS: readonly SupportInboxFilter[] = ['open', 'waitingOnUs', 'resolved']

const parseSupportInboxSearch = (
  searchStr: string
): {filter: SupportInboxFilter; search: string | null} => {
  const searchParams = new URLSearchParams(searchStr)
  const filterParam = searchParams.get('filter')
  const filter = FILTERS.find((supportInboxFilter) => supportInboxFilter === filterParam) ?? 'open'
  const search = searchParams.get('q')?.trim()
  return {filter, search: search || null}
}

export default parseSupportInboxSearch
