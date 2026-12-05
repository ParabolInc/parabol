import type {ScopeKind} from './ScopeFilterValue'

interface ScopeKindCopy {
  label: string
  allLabel: string
  pickerPrefix: string
  menuLabel: string
  menuHeading: string
  clearLabel: string
  searchPlaceholder: string
  noMatchLabel: string
}

const SCOPE_KIND_COPY: Record<ScopeKind, ScopeKindCopy> = {
  organization: {
    label: 'Organization',
    allLabel: 'All organizations',
    pickerPrefix: 'Organization: ',
    menuLabel: 'Organizations',
    menuHeading: 'Your organizations',
    clearLabel: 'Show all organizations',
    searchPlaceholder: 'Search organizations',
    noMatchLabel: 'No organizations found!'
  },
  team: {
    label: 'Team',
    allLabel: 'All teams',
    pickerPrefix: 'Team: ',
    menuLabel: 'Teams',
    menuHeading: 'Your teams',
    clearLabel: 'Show all teams',
    searchPlaceholder: 'Search teams',
    noMatchLabel: 'No teams found!'
  },
  page: {
    label: 'Page',
    allLabel: 'All Pages',
    pickerPrefix: 'Page: ',
    menuLabel: 'Pages',
    menuHeading: 'Pages with something for you',
    clearLabel: 'Show all Pages',
    searchPlaceholder: 'Find a Page',
    noMatchLabel: 'No Pages found!'
  }
}

export default SCOPE_KIND_COPY
