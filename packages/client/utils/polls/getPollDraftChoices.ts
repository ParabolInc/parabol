import {Polls} from '../../types/constEnums'

const getPollDraftChoices = (options: readonly string[]): string[] =>
  options
    .map((option) => option.trim())
    .filter((choice) => choice.length >= Polls.MIN_OPTION_TITLE_LENGTH)

export default getPollDraftChoices
