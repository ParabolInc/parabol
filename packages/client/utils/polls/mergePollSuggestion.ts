import {Polls} from '../../types/constEnums'
import type {PollDraftValues} from './getPollDraftError'

export type PollSuggestion = {
  title: string
  options: readonly string[]
}

const toChoiceKey = (choice: string) => choice.trim().toLowerCase()

const mergePollSuggestion = (
  draft: PollDraftValues,
  suggestion: PollSuggestion
): PollDraftValues => {
  const title = draft.title.trim()
    ? draft.title
    : suggestion.title.trim().slice(0, Polls.MAX_TITLE_LENGTH)
  const isEveryRowBlank = draft.options.every((option) => !option.trim())
  const keptOptions = isEveryRowBlank ? [] : draft.options
  const choiceKeys = new Set(keptOptions.map(toChoiceKey).filter(Boolean))
  const suggestedChoices: string[] = []
  for (const option of suggestion.options) {
    const choice = option.trim().slice(0, Polls.MAX_OPTION_TITLE_LENGTH)
    const choiceKey = toChoiceKey(choice)
    if (!choiceKey || choiceKeys.has(choiceKey)) continue
    choiceKeys.add(choiceKey)
    suggestedChoices.push(choice)
  }
  if (isEveryRowBlank) {
    const options = suggestedChoices.slice(0, Polls.MAX_OPTIONS)
    while (options.length < Polls.MIN_OPTIONS) options.push('')
    return {...draft, title, options}
  }
  const filledOptions = draft.options.map((option) =>
    option.trim() ? option : (suggestedChoices.shift() ?? option)
  )
  const options = [...filledOptions, ...suggestedChoices].slice(0, Polls.MAX_OPTIONS)
  return {...draft, title, options}
}

export default mergePollSuggestion
