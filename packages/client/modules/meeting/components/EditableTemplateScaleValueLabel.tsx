import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {EditableTemplateScaleValueLabel_scale$key} from '~/__generated__/EditableTemplateScaleValueLabel_scale.graphql'
import type {EditableTemplateScaleValueLabel_scaleValue$key} from '~/__generated__/EditableTemplateScaleValueLabel_scaleValue.graphql'
import UpdatePokerTemplateScaleValueMutation from '~/mutations/UpdatePokerTemplateScaleValueMutation'
import EditableText from '../../../components/EditableText'
import useAtmosphere from '../../../hooks/useAtmosphere'
import useMutationProps from '../../../hooks/useMutationProps'
import {cn} from '../../../ui/cn'
import isSpecialPokerLabel from '../../../utils/isSpecialPokerLabel'
import {legitifyScaleValueLabel} from './scaleValueRules'

interface Props {
  isHover: boolean
  scale: EditableTemplateScaleValueLabel_scale$key
  scaleValue: EditableTemplateScaleValueLabel_scaleValue$key
}

const EditableTemplateScaleValueLabel = (props: Props) => {
  const {isHover, scaleValue: scaleValueRef, scale: scaleRef} = props
  const scale = useFragment(
    graphql`
      fragment EditableTemplateScaleValueLabel_scale on TemplateScale {
        id
        values {
          id
          label
          color
        }
      }
    `,
    scaleRef
  )
  const scaleValue = useFragment(
    graphql`
      fragment EditableTemplateScaleValueLabel_scaleValue on TemplateScaleValue {
        id
        label
        color
      }
    `,
    scaleValueRef
  )
  const {id: scaleId} = scale
  const {id: scaleValueId, label, color} = scaleValue
  const atmosphere = useAtmosphere()
  const {onError, error, onCompleted, submitMutation, submitting} = useMutationProps({
    errorDisplay: 'inline'
  })

  const handleSubmit = (rawScaleLabel: string) => {
    if (submitting) return
    const {error, value: newLabel} = validate(rawScaleLabel)
    if (error) return
    submitMutation()

    const oldScaleValue = {label, color}
    const newScaleValue = {label: newLabel, color}
    UpdatePokerTemplateScaleValueMutation(
      atmosphere,
      {scaleId, oldScaleValue, newScaleValue},
      {onError, onCompleted}
    )
  }

  const legitify = (value: string) =>
    legitifyScaleValueLabel(
      value,
      scale.values.filter(({id}) => id !== scaleValueId).map(({label}) => label)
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

  const disabled = isSpecialPokerLabel(scaleValue.label)
  return (
    <EditableText
      className={cn('p-0 text-sm leading-6', disabled ? 'select-none' : 'select-auto')}
      disabled={disabled}
      error={error?.message}
      hideIcon={!isHover}
      handleSubmit={handleSubmit}
      initialValue={scaleValue.label}
      maxLength={5}
      validate={validate}
      placeholder={''}
    />
  )
}

export default EditableTemplateScaleValueLabel
