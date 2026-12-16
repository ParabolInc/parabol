import palettePickerOptions from '../../../styles/palettePickerOptions'
import {PALETTE} from '../../../styles/paletteV3'
import {Threshold} from '../../../types/constEnums'
import isSpecialPokerLabel from '../../../utils/isSpecialPokerLabel'
import Legitity from '../../../validation/Legitity'

interface ScaleValue {
  label: string
  color: string
}

const getNumberedLabels = (values: readonly Pick<ScaleValue, 'label'>[]) =>
  values.map(({label}) => label).filter((label) => !isSpecialPokerLabel(label))

export const predictNextScaleValueLabel = (values: readonly Pick<ScaleValue, 'label'>[]) => {
  const numberedLabels = getNumberedLabels(values)
  const nextLabel = Number(numberedLabels[numberedLabels.length - 1]) + 1
  const isNextLabelValid =
    !Number.isNaN(nextLabel) &&
    nextLabel >= 0 &&
    nextLabel < 100 &&
    !numberedLabels.includes(String(nextLabel))
  return isNextLabelValid ? String(nextLabel) : null
}

export const pickNewScaleValueColor = (values: readonly ScaleValue[]) => {
  const pickedColors = values
    .filter(({label}) => !isSpecialPokerLabel(label))
    .map(({color}) => color)
  const lastColor = pickedColors[pickedColors.length - 1] || PALETTE.JADE_400
  const unusedColor = palettePickerOptions
    .map(({hex}) => hex)
    .find((hex) => !pickedColors.includes(hex))
  return unusedColor || lastColor
}

export const legitifyNewScaleValueLabel = (
  value: string,
  values: readonly Pick<ScaleValue, 'label'>[]
) =>
  new Legitity(value)
    .trim()
    .required('Please enter a value')
    .max(
      Threshold.POKER_SCALE_VALUE_MAX_LENGTH,
      `Value cannot be longer than ${Threshold.POKER_SCALE_VALUE_MAX_LENGTH} characters`
    )
    .test((mVal) => {
      if (!mVal) return undefined
      const isDupe = values.some(({label}) => label.toLowerCase() === mVal.toLowerCase())
      return isDupe ? 'That value already exists' : undefined
    })
