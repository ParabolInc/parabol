import {plaintextToTipTap} from '../../client/shared/tiptap/plaintextToTipTap'

export const toStoredIcebreakerQuestion = (text: string) => JSON.stringify(plaintextToTipTap(text))

// Past meetings saved the question as DraftJS (before Dec 2024) or TipTap JSON, so compare the words alone
const textOfContent = (node: unknown): string => {
  if (!node || typeof node !== 'object') return ''
  const {text, content, blocks} = node as {text?: unknown; content?: unknown; blocks?: unknown}
  if (typeof text === 'string') return text
  const children = Array.isArray(content) ? content : Array.isArray(blocks) ? blocks : []
  return children.map(textOfContent).join(' ')
}

export const getQuestionText = (storedQuestion: string) => {
  try {
    return textOfContent(JSON.parse(storedQuestion))
  } catch {
    return storedQuestion
  }
}

const normalizeQuestion = (text: string) =>
  text
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ')
    .replace(/[\s?.!]+$/, '')
    .trim()

export const toQuestionKey = (storedQuestion: unknown) =>
  typeof storedQuestion === 'string' ? normalizeQuestion(getQuestionText(storedQuestion)) : ''

export const isSameIcebreakerQuestion = (storedQuestion: string, otherStoredQuestion: string) =>
  toQuestionKey(storedQuestion) === toQuestionKey(otherStoredQuestion)
