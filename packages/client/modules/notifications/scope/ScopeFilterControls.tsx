import {type ReactNode, type Ref, useState} from 'react'
import hasScopePicker from './hasScopePicker'
import ScopeFilter from './ScopeFilter'
import type {ScopeFilterValue, ScopeKind, ScopeOptionsByKind} from './ScopeFilterValue'
import ScopePicker from './ScopePicker'

interface Props {
  scope: ScopeFilterValue
  scopeOptionsByKind: ScopeOptionsByKind
  onRefineScope: (scope: ScopeFilterValue) => void
  onPickerQueryChange?: (kind: ScopeKind, query: string) => void
  pickerSearchMaxLengthByKind?: Partial<Record<ScopeKind, number>>
  isSupportOffered?: boolean
  scopeFilterClassName?: string
  allPillRef?: Ref<HTMLButtonElement>
  pickerAside?: ReactNode
}

interface OpenPicker {
  kind: ScopeKind
  isFromPill: boolean
}

const ScopeFilterControls = (props: Props) => {
  const {scope, scopeOptionsByKind, onRefineScope, onPickerQueryChange} = props
  const {pickerSearchMaxLengthByKind, isSupportOffered, scopeFilterClassName, allPillRef} = props
  const {pickerAside} = props
  const [openPicker, setOpenPicker] = useState<OpenPicker | null>(null)
  const getPickerScope = (value: ScopeFilterValue) =>
    value.kind !== 'all' &&
    value.kind !== 'support' &&
    hasScopePicker(value.kind, scopeOptionsByKind[value.kind])
      ? value
      : null
  const pickKind = (kind: ScopeFilterValue['kind']) => {
    const kindScope: ScopeFilterValue =
      kind === 'all' || kind === 'support' ? {kind} : {kind, id: null}
    if (kind !== scope.kind) onRefineScope(kindScope)
    const pillPickerScope = getPickerScope(kindScope)
    setOpenPicker(pillPickerScope && {kind: pillPickerScope.kind, isFromPill: true})
  }
  const pickerScope = getPickerScope(scope)
  return (
    <>
      <ScopeFilter
        kind={scope.kind}
        onPickKind={pickKind}
        isSupportOffered={isSupportOffered}
        className={scopeFilterClassName}
        allPillRef={allPillRef}
      />
      {pickerScope && (
        <ScopePicker
          kind={pickerScope.kind}
          options={scopeOptionsByKind[pickerScope.kind]}
          pickedId={pickerScope.id}
          isOpen={openPicker?.kind === pickerScope.kind}
          shouldFocusFirstItem={openPicker?.isFromPill === true}
          onOpenChange={(isOpen) =>
            setOpenPicker(isOpen ? {kind: pickerScope.kind, isFromPill: false} : null)
          }
          onPick={(id) => onRefineScope({kind: pickerScope.kind, id})}
          onQueryChange={
            onPickerQueryChange && ((query) => onPickerQueryChange(pickerScope.kind, query))
          }
          searchMaxLength={pickerSearchMaxLengthByKind?.[pickerScope.kind]}
          aside={pickerAside}
        />
      )}
    </>
  )
}

export default ScopeFilterControls
