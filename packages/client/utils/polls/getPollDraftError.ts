import {Polls} from '../../types/constEnums'

export type PollDraftValues = {
  title: string
  options: string[]
  allowMultiple: boolean
  isAnonymous: boolean
  hideResults: boolean
}

const getPollDraftError = (draft: PollDraftValues): string | null => {
  const title = draft.title.trim()
  if (title.length < Polls.MIN_TITLE_LENGTH) return 'Add a question'
  if (title.length > Polls.MAX_TITLE_LENGTH) {
    return `Keep the question to ${Polls.MAX_TITLE_LENGTH} characters or fewer`
  }
  const choices = draft.options
    .map((option) => option.trim())
    .filter((choice) => choice.length >= Polls.MIN_OPTION_TITLE_LENGTH)
  if (choices.length < Polls.MIN_OPTIONS) return `Add at least ${Polls.MIN_OPTIONS} choices`
  if (choices.length > Polls.MAX_OPTIONS) return `Use ${Polls.MAX_OPTIONS} choices or fewer`
  if (choices.some((choice) => choice.length > Polls.MAX_OPTION_TITLE_LENGTH)) {
    return `Keep each choice to ${Polls.MAX_OPTION_TITLE_LENGTH} characters or fewer`
  }
  const distinctChoices = new Set(choices.map((choice) => choice.toLowerCase()))
  if (distinctChoices.size !== choices.length) return 'Each choice must be different'
  return null
}

export default getPollDraftError
