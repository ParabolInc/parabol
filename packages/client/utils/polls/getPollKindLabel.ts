import isScalePoll from './isScalePoll'

const getPollKindLabel = (optionTitles: readonly string[], allowMultiple: boolean) => {
  if (isScalePoll(optionTitles)) return `${optionTitles[0]} to ${optionTitles.at(-1)}`
  return allowMultiple ? 'Pick any' : 'Pick one'
}

export default getPollKindLabel
