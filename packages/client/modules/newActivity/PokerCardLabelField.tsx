import {type FormEvent, useRef, useState} from 'react'
import useAtmosphere from '../../hooks/useAtmosphere'
import useMutationProps from '../../hooks/useMutationProps'
import UpdatePokerTemplateScaleValueMutation from '../../mutations/UpdatePokerTemplateScaleValueMutation'
import {Threshold} from '../../types/constEnums'
import {legitifyScaleValueLabel} from '../meeting/components/scaleValueRules'

interface Props {
  scaleId: string
  label: string
  color: string
  // every other card's label, so a rename can't repeat one
  takenLabels: readonly string[]
}

const PokerCardLabelField = ({scaleId, label, color, takenLabels}: Props) => {
  const atmosphere = useAtmosphere()
  const {error, onError, onCompleted, submitMutation, submitting} = useMutationProps({
    errorDisplay: 'inline'
  })
  const [draftLabel, setDraftLabel] = useState<string | null>(null)
  // Enter commits and unmounts the input, so a blur that follows must not commit again
  const isClosedRef = useRef(true)
  const startEditing = () => {
    isClosedRef.current = false
    setDraftLabel(label)
  }
  const stopEditing = () => {
    isClosedRef.current = true
    setDraftLabel(null)
    onCompleted()
  }
  const rename = () => {
    if (isClosedRef.current || draftLabel === null) return true
    const {error: labelError, value} = legitifyScaleValueLabel(draftLabel, takenLabels)
    if (value === label) {
      stopEditing()
      return true
    }
    if (labelError) {
      onError(new Error(labelError))
      return false
    }
    if (submitting) return false
    isClosedRef.current = true
    submitMutation()
    UpdatePokerTemplateScaleValueMutation(
      atmosphere,
      {scaleId, oldScaleValue: {label, color}, newScaleValue: {label: value, color}},
      {onError, onCompleted}
    )
    setDraftLabel(null)
    return true
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    rename()
  }
  if (draftLabel === null) {
    return (
      <button
        type='button'
        aria-label={`Rename the ${label} card`}
        onClick={startEditing}
        className='-mx-1 cursor-text rounded-md border-0 bg-transparent px-1 py-0 text-inherit [font:inherit] hover:bg-white/25'
      >
        {label}
      </button>
    )
  }
  return (
    <form onSubmit={submit} className='-mx-1'>
      <input
        autoFocus
        aria-label={`Rename the ${label} card`}
        value={draftLabel}
        maxLength={Threshold.POKER_SCALE_VALUE_MAX_LENGTH}
        onChange={(e) => setDraftLabel(e.target.value)}
        onFocus={(e) => e.target.select()}
        onBlur={() => {
          if (!rename()) stopEditing()
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') stopEditing()
        }}
        className='block w-14 rounded-md border-0 bg-white px-1 py-0 text-slate-700 outline-none [font:inherit] [text-shadow:none]'
      />
      {error && (
        <span className='absolute top-full left-0 z-10 mt-1 whitespace-nowrap rounded-md bg-white px-1.5 py-0.5 font-normal text-tomato-600 text-xs leading-4 [text-shadow:none]'>
          {error.message}
        </span>
      )}
    </form>
  )
}

export default PokerCardLabelField
