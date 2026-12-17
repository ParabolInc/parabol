import graphql from 'babel-plugin-relay/macro'
import type * as React from 'react'
import {type FormEvent, useEffect, useRef, useState} from 'react'
import {useFragment} from 'react-relay'
import useAtmosphere from '~/hooks/useAtmosphere'
import useMutationProps from '~/hooks/useMutationProps'
import {Cancel as CancelIcon} from '~/ui/icons'
import type {NewTemplateScaleValueLabelInput_scale$key} from '../../../__generated__/NewTemplateScaleValueLabelInput_scale.graphql'
import useScrollIntoView from '../../../hooks/useScrollIntoVIew'
import AddPokerTemplateScaleValueMutation from '../../../mutations/AddPokerTemplateScaleValueMutation'
import EditableTemplateScaleValueColor from './EditableTemplateScaleValueColor'
import {
  legitifyScaleValueLabel,
  pickNewScaleValueColor,
  predictNextScaleValueLabel
} from './scaleValueRules'

interface Props {
  closeAdding: () => void
  scale: NewTemplateScaleValueLabelInput_scale$key
}

const NewTemplateScaleValueLabelInput = (props: Props) => {
  const atmosphere = useAtmosphere()
  const {error, onError, onCompleted, submitMutation, submitting} = useMutationProps({
    errorDisplay: 'inline'
  })
  const {closeAdding, scale: scaleRef} = props
  const scale = useFragment(
    graphql`
      fragment NewTemplateScaleValueLabelInput_scale on TemplateScale {
        ...EditableTemplateScaleValueColor_scale
        id
        values {
          id
          label
          color
          sortOrder
        }
      }
    `,
    scaleRef
  )
  const {id: scaleId, values} = scale
  const [newScaleValueLabel, setNewScaleValueLabel] = useState('')
  const [scaleValueColor, setScaleValueColor] = useState('')
  const isEmpty = !newScaleValueLabel
  useEffect(() => {
    setScaleValueColor(pickNewScaleValueColor(values))
  }, [scale])

  const legitify = (value: string) =>
    legitifyScaleValueLabel(
      value,
      values.map(({label}) => label)
    )

  const validate = (rawValue: string) => {
    const res = legitify(rawValue)
    if (res.error) {
      onError(new Error(res.error))
    } else {
      onCompleted()
    }
    return res
  }

  const handleBlur = (e: React.FocusEvent) => {
    if (!isEmpty) {
      handleCreateNewLabel(e)
    }
    closeAdding()
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      closeAdding()
    }
  }

  const handleCreateNewLabel = (e: FormEvent) => {
    e.preventDefault()
    const {error} = validate(newScaleValueLabel)
    if (submitting || error) return
    submitMutation()
    const scaleValue = {
      color: scaleValueColor,
      label: newScaleValueLabel
    }
    setNewScaleValueLabel('')
    AddPokerTemplateScaleValueMutation(
      atmosphere,
      {scaleId, scaleValue},
      {
        onError,
        onCompleted
      }
    )
  }
  const ref = useRef<HTMLDivElement>(null)
  useScrollIntoView(ref, isEmpty)
  const placeholder = predictNextScaleValueLabel(values) ?? 'Enter a new scale value'
  return (
    <div
      ref={ref}
      className='flex w-full cursor-pointer items-center px-4 py-2 text-[14px] leading-6'
    >
      <EditableTemplateScaleValueColor
        scale={scale}
        scaleValueColor={scaleValueColor}
        scaleValueLabel={newScaleValueLabel}
        setScaleValueColor={setScaleValueColor}
      />
      <form onSubmit={handleCreateNewLabel} className='flex w-full flex-col pl-4'>
        <input
          className='m-0 w-full appearance-none border-none bg-transparent p-0 text-[14px] text-fg-primary leading-6 outline-none'
          autoFocus
          onChange={(e) => {
            setNewScaleValueLabel(e.target.value)
            validate(e.target.value)
          }}
          placeholder={placeholder}
          onBlur={handleBlur}
          onKeyDown={handleKeyDown}
          value={newScaleValueLabel}
          type='text'
        />
        {error && <div className='text-[14px] text-fg-error'>{error.message}</div>}
      </form>
      <div
        className='ml-auto flex h-6 w-6 cursor-pointer items-center justify-center p-0 text-fg-secondary [&_svg]:text-[18px]'
        onClick={closeAdding}
      >
        <CancelIcon />
      </div>
    </div>
  )
}

export default NewTemplateScaleValueLabelInput
