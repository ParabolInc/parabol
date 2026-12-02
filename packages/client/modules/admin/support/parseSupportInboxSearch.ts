import type {SupportInboxFilterEnum} from '../../../__generated__/SupportInboxPageQuery.graphql'

export const SUPPORT_INBOX_PAGE_SIZE = 25

const FILTERS = [
  'open',
  'waitingOnUs',
  'resolved'
] as const satisfies readonly SupportInboxFilterEnum[]

const parseSupportInboxSearch = (
  searchStr: string
): {filter: SupportInboxFilterEnum; search: string | null} => {
  const searchParams = new URLSearchParams(searchStr)
  const filterParam = searchParams.get('filter')
  const filter = FILTERS.find((supportInboxFilter) => supportInboxFilter === filterParam) ?? 'open'
  const search = searchParams.get('q')?.trim()
  return {filter, search: search || null}
}

export default parseSupportInboxSearch
