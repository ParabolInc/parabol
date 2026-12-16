import type {Ref} from 'react'
import {cn} from '../../../ui/cn'
import filterPillClassName from '../../../ui/filterPillClassName'
import focusOutlineClassName from '../../../ui/focusOutlineClassName'
import {SCOPE_KINDS, type ScopeFilterValue} from './ScopeFilterValue'
import SCOPE_KIND_COPY, {SUPPORT_PILL_COPY} from './scopeKindCopy'

type PillKind = ScopeFilterValue['kind']
type KindPill = Exclude<PillKind, 'all'>

interface Props {
  kind: PillKind
  onPickKind: (kind: PillKind) => void
  isSupportOffered?: boolean
  className?: string
  allPillRef?: Ref<HTMLButtonElement>
}

const pillClassName = cn(filterPillClassName, focusOutlineClassName)

const getKindPills = (isSupportOffered: boolean | undefined): readonly KindPill[] =>
  isSupportOffered ? [...SCOPE_KINDS, 'support'] : SCOPE_KINDS

const getPillCopy = (pillKind: KindPill) =>
  pillKind === 'support' ? SUPPORT_PILL_COPY : SCOPE_KIND_COPY[pillKind]

const ScopeFilter = ({kind, onPickKind, isSupportOffered, className, allPillRef}: Props) => (
  <div role='group' aria-label='Show items about' className={cn(className, 'flex flex-wrap gap-2')}>
    <button
      ref={allPillRef}
      type='button'
      aria-pressed={kind === 'all'}
      onClick={() => onPickKind('all')}
      className={pillClassName}
    >
      All
    </button>
    {getKindPills(isSupportOffered).map((pillKind) => {
      const {pillLabel, Icon} = getPillCopy(pillKind)
      return (
        <button
          key={pillKind}
          type='button'
          aria-pressed={kind === pillKind}
          onClick={() => onPickKind(pillKind)}
          className={pillClassName}
        >
          <Icon className='size-3.5' />
          {pillLabel}
        </button>
      )
    })}
  </div>
)

export default ScopeFilter
