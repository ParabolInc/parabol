export const SCOPE_KINDS = ['organization', 'team', 'page'] as const

export type ScopeKind = (typeof SCOPE_KINDS)[number]

export interface ScopeOption {
  id: string
  name: string
  group?: string
  detail?: string | null
  isLocked?: boolean
}

export type ScopeOptionsByKind = Record<ScopeKind, readonly ScopeOption[]>

export type ScopeFilterValue =
  | {kind: 'all'}
  | {kind: 'support'}
  | {kind: ScopeKind; id: string | null}

export interface ScopeFilterSearch {
  about?: ScopeKind | 'support'
  orgId?: string
  teamId?: string
  pageId?: string
  show?: string
}

export const SCOPE_ID_PARAMS = {
  organization: 'orgId',
  team: 'teamId',
  page: 'pageId'
} as const satisfies Record<ScopeKind, keyof ScopeFilterSearch>
