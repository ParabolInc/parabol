import type {useHistoryPageSearch_query$data} from '../../../__generated__/useHistoryPageSearch_query.graphql'
import getPageDisplayTitle from '../../pages/getPageDisplayTitle'
import type {ScopeOption} from '../scope/ScopeFilterValue'

type HistoryPages = useHistoryPageSearch_query$data['viewer']['historyPages']

const getHistoryPageOptions = (historyPages: HistoryPages): ScopeOption[] =>
  historyPages.map(({id, title, isSyncedBlock, access, team}) => ({
    id,
    name: getPageDisplayTitle(title, isSyncedBlock),
    detail: team?.name ?? null,
    isLocked: !access.viewer
  }))

export default getHistoryPageOptions
