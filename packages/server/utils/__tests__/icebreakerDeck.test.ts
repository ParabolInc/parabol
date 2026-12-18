import getKysely from '../../postgres/getKysely'
import {selectIcebreakerCards} from '../../postgres/select'
import type {IcebreakerCard} from '../../postgres/types'
import {indexIcebreakerQuestions, toStoredIcebreakerQuestion} from '../dealIcebreakerCard'

let deck: IcebreakerCard[]
let getIcebreakerCardIdForQuestion: ReturnType<typeof indexIcebreakerQuestions>

beforeAll(async () => {
  deck = await selectIcebreakerCards().execute()
  getIcebreakerCardIdForQuestion = indexIcebreakerQuestions(deck)
})
afterAll(async () => {
  await getKysely().destroy()
})

test('every card has its own id and its own text', () => {
  const ids = deck.map(({id}) => id)
  const texts = deck.map(({text}) => text.toLowerCase())
  expect(new Set(ids).size).toBe(ids.length)
  expect(new Set(texts).size).toBe(texts.length)
})

test('the deck holds 304 cards: 264 questions, 22 pictures and 18 spectrums', () => {
  const countOf = (kind: string) => deck.filter((card) => card.kind === kind).length
  expect(deck).toHaveLength(304)
  expect(countOf('question')).toBe(264)
  expect(countOf('picture')).toBe(22)
  expect(countOf('spectrum')).toBe(18)
})

test('the wording of each card and its aliases point to the same permanent id', () => {
  for (const {id, text, legacyTexts} of deck) {
    for (const wording of [text, ...legacyTexts]) {
      expect(getIcebreakerCardIdForQuestion(toStoredIcebreakerQuestion(wording))).toBe(id)
    }
  }
  expect(getIcebreakerCardIdForQuestion('What’s your guilty pleasure right now?')).toBeUndefined()
})

test('a question matches its card in every format meetings have saved it in', () => {
  const cardId = getIcebreakerCardIdForQuestion(
    toStoredIcebreakerQuestion('What’s something you’re worried about?')
  )
  expect(cardId).toBe('q003')
  const draftJs = JSON.stringify({
    blocks: [{key: 'a1b2c', text: "What's something you're worried about", type: 'unstyled'}],
    entityMap: {}
  })
  const tipTapWithAttrs = JSON.stringify({
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        attrs: {textAlign: null},
        content: [{type: 'text', text: 'What’s something you’re worried about?  '}]
      }
    ]
  })
  expect(getIcebreakerCardIdForQuestion(draftJs)).toBe(cardId)
  expect(getIcebreakerCardIdForQuestion(tipTapWithAttrs)).toBe(cardId)
  expect(getIcebreakerCardIdForQuestion('What’s something you’re worried about?')).toBe(cardId)
  expect(getIcebreakerCardIdForQuestion(undefined)).toBeUndefined()
  expect(getIcebreakerCardIdForQuestion('')).toBeUndefined()
})

test('older wordings from the question list’s history count as plays of their cards', () => {
  const cardIdsByOlderWording = {
    'If you could get advice from anyone in the world today, whom would you ask, and what?': 'q014',
    'If you could be fluent in another language instantly, which would you choose, and why?':
      'q098',
    'What’s an adventurous thing you’ve done?': 'q148',
    'What’s a food that always reminds you of childhood?': 'q201',
    'What do your parents think you do for work?': 'q209',
    'What do your family think you do for work?': 'q209',
    'Which do you prefer, oceans or mountains? Why?': 's16'
  }
  Object.entries(cardIdsByOlderWording).forEach(([olderWording, cardId]) => {
    expect(getIcebreakerCardIdForQuestion(toStoredIcebreakerQuestion(olderWording))).toBe(cardId)
  })
})

test('spectrum cards, and only spectrum cards, have a picture and two ends that say what they mean', () => {
  deck.forEach(({kind, spectrum}) => {
    expect(!!spectrum).toBe(kind === 'spectrum')
    if (!spectrum) return
    for (const {label, description} of [spectrum.start, spectrum.end]) {
      expect(label.length).toBeGreaterThan(0)
      expect(label.length).toBeLessThanOrEqual(24)
      expect(description.length).toBeGreaterThan(label.length)
      expect(description.length).toBeLessThanOrEqual(48)
    }
  })
})

test('every spectrum has a picture of its own', () => {
  const pictures = deck.flatMap(({spectrum}) => (spectrum ? [spectrum.artworkKey] : []))
  expect(new Set(pictures).size).toBe(pictures.length)
})
