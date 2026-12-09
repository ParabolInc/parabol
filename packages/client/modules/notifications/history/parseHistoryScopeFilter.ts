import parseScopeFilter from '../scope/parseScopeFilter'
import type {ScopeFilterValue} from '../scope/ScopeFilterValue'
import isSupportChatOn from '../support/isSupportChatOn'

const parseHistoryScopeFilter = (searchStr: string): ScopeFilterValue =>
  new URLSearchParams(searchStr).get('about') === 'support' && isSupportChatOn()
    ? {kind: 'support'}
    : parseScopeFilter(searchStr)

export default parseHistoryScopeFilter
