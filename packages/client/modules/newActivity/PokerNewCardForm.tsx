import graphql from 'babel-plugin-relay/macro'
import {type FocusEvent, type FormEvent, useState} from 'react'
import {useFragment} from 'react-relay'
import type {PokerNewCardForm_scale$key} from '../../__generated__/PokerNewCardForm_scale.graphql'
import useAtmosphere from '../../hooks/useAtmosphere'
import useMutationProps from '../../hooks/useMutationProps'
import AddPokerTemplateScaleValueMutation from '../../mutations/AddPokerTemplateScaleValueMutation'
import {Threshold} from '../../types/constEnums'
import getPokerCardBackground from '../../utils/getPokerCardBackground'
import {
  legitifyScaleValueLabel,
  pickNewScaleValueColor,
  predictNextScaleValueLabel
} from '../meeting/components/scaleValueRules'

interface Props {
  scaleRef: PokerNewCardForm_scale$key
  onClose: () => void
}

// Enter with nothing typed adds the predicted value, and the form stays open for the next card
const PokerNewCardForm = ({scaleRef, onClose}: Props) => {
  const scale = useFragment(
    graphql`
      fragment PokerNewCardForm_scale on TemplateScale {
        id
        values {
          label
          color
        }
      }
    `,
    scaleRef
  )
  const {id: scaleId, values} = scale
  const atmosphere = useAtmosphere()
  const {error, onError, onCompleted, submitMutation, submitting} = useMutationProps({
    errorDisplay: 'inline'
  })
  const [typedLabel, setTypedLabel] = useState('')
  const predictedLabel = predictNextScaleValueLabel(values)
  const color = pickNewScaleValueColor(values)
  const addCard = (label: string) => {
    const {error: labelError, value} = legitifyScaleValueLabel(
      label,
      values.map(({label: takenLabel}) => takenLabel)
    )
    if (labelError) {
      onError(new Error(labelError))
      return
    }
    if (submitting) return
    submitMutation()
    setTypedLabel('')
    AddPokerTemplateScaleValueMutation(
      atmosphere,
      {scaleId, scaleValue: {label: value, color}},
      {onError, onCompleted}
    )
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    addCard(typedLabel || predictedLabel || '')
  }
  const closeOnBlur = (e: FocusEvent<HTMLFormElement>) => {
    if (e.currentTarget.contains(e.relatedTarget)) return
    if (typedLabel.trim()) addCard(typedLabel)
    onClose()
  }
  return (
    <form
      onSubmit={submit}
      onBlur={closeOnBlur}
      className='flex size-full flex-col items-start gap-2 rounded-md p-2'
      style={{background: getPokerCardBackground(color)}}
    >
      <input
        autoFocus
        aria-label='New card value'
        value={typedLabel}
        placeholder={predictedLabel ?? ''}
        maxLength={Threshold.POKER_SCALE_VALUE_MAX_LENGTH}
        onChange={(e) => setTypedLabel(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose()
        }}
        className='w-14 rounded-md border-0 bg-white px-2 py-0 font-semibold text-[20px] text-slate-700 leading-8 outline-none placeholder:text-slate-400'
      />
      <button
        type='submit'
        className='cursor-pointer rounded-md border-0 bg-white px-2 py-1 font-semibold text-slate-700 text-sm leading-5 hover:bg-slate-100'
      >
        Add
      </button>
      {error && (
        <span className='rounded-md bg-white px-1.5 py-0.5 text-tomato-600 text-xs leading-4'>
          {error.message}
        </span>
      )}
    </form>
  )
}

export default PokerNewCardForm
