import {cn} from '../../../ui/cn'
import filterPillClassName from '../../../ui/filterPillClassName'
import focusOutlineClassName from '../../../ui/focusOutlineClassName'
import type {ScopeKind} from './ScopeFilterValue'
import SCOPE_KIND_COPY from './scopeKindCopy'

type PillKind = ScopeKind | 'all'

interface Props {
  kind: PillKind
  onPickKind: (kind: PillKind) => void
}

const SCOPE_KINDS = ['organization', 'team', 'page'] as const satisfies readonly ScopeKind[]
const pillClassName = cn(filterPillClassName, focusOutlineClassName)

const ScopeFilter = ({kind, onPickKind}: Props) => (
  <div role='group' aria-label='Show items about' className='mt-3 flex flex-wrap gap-2'>
    <button
      type='button'
      aria-pressed={kind === 'all'}
      onClick={() => onPickKind('all')}
      className={pillClassName}
    >
      All
    </button>
    {SCOPE_KINDS.map((scopeKind) => {
      const {label, Icon} = SCOPE_KIND_COPY[scopeKind]
      return (
        <button
          key={scopeKind}
          type='button'
          aria-pressed={kind === scopeKind}
          onClick={() => onPickKind(scopeKind)}
          className={pillClassName}
        >
          <Icon className='size-3.5' />
          {label}
        </button>
      )
    })}
  </div>
)

export default ScopeFilter
