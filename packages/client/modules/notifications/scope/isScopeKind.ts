import {SCOPE_ID_PARAMS, type ScopeKind} from './ScopeFilterValue'

const isScopeKind = (about: unknown): about is ScopeKind =>
  typeof about === 'string' && Object.hasOwn(SCOPE_ID_PARAMS, about)

export default isScopeKind
