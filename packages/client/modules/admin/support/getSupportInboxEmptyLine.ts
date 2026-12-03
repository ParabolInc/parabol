import type {SupportInboxFilterEnum} from '../../../__generated__/SupportInboxPageQuery.graphql'

const EMPTY_LINES: Record<SupportInboxFilterEnum, string> = {
  open: 'No open conversations.',
  waitingOnUs: 'Nothing is waiting on us.',
  resolved: 'No resolved conversations yet.'
}

const getSupportInboxEmptyLine = (filter: SupportInboxFilterEnum, search: string | null) =>
  search ? `No conversations match “${search}”.` : EMPTY_LINES[filter]

export default getSupportInboxEmptyLine
