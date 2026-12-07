import type {ScopeKind, ScopeOption} from './ScopeFilterValue'

const hasScopePicker = (kind: ScopeKind, options: readonly ScopeOption[]) =>
  kind !== 'organization' || options.length >= 2

export default hasScopePicker
