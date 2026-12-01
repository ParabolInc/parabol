import type {SupportInboxFilter} from './parseSupportInboxSearch'

const EMPTY_LINES: Record<SupportInboxFilter, string> = {
  open: 'No open conversations.',
  waitingOnUs: 'Nothing is waiting on us.',
  resolved: 'No resolved conversations yet.'
}

const getSupportInboxEmptyLine = (filter: SupportInboxFilter, search: string | null) =>
  search ? `No conversations match “${search}”.` : EMPTY_LINES[filter]

export default getSupportInboxEmptyLine
