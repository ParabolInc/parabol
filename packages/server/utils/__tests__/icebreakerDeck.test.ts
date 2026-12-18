import {getIcebreakerCardIdForQuestion, toStoredIcebreakerQuestion} from '../dealIcebreakerCard'
import {ICEBREAKER_DECK} from '../icebreakerDeck'
import {legacyIcebreakerQuestions} from './legacyIcebreakerQuestions'

const retiredQuestions = [
  'You’ve died but instead of entering the afterlife, you’ve entered Earth 2.0. What is something that makes Earth 2.0 better?',
  'If you could rid the world of one thing, what would it be?',
  'What’s something you would change if you ran the world?',
  'What’s a cause or purpose you deeply believe in?',
  'Are there any aspects of your personality that hold you back? How do you adapt?',
  'If you could do something that you don’t do because it’s bad for you, but you could do it without any repercussions — what would you do?',
  'If you were a cocktail, which would you be today?',
  'Make a choice: Never hear music again or lose the ability to read?',
  'What are you looking forward to?',
  'What’s something people don’t know about you?',
  'What’s a TV show you recommend to everyone?',
  'What’s your guilty pleasure right now?'
]

test('every card has its own id and its own text', () => {
  const ids = ICEBREAKER_DECK.map(({id}) => id)
  const texts = ICEBREAKER_DECK.map(({text}) => text.toLowerCase())
  expect(new Set(ids).size).toBe(ids.length)
  expect(new Set(texts).size).toBe(texts.length)
})

test('the deck holds 304 cards: 264 questions, 22 pictures and 18 spectrums', () => {
  const countOf = (kind: string) => ICEBREAKER_DECK.filter((card) => card.kind === kind).length
  expect(ICEBREAKER_DECK).toHaveLength(304)
  expect(countOf('question')).toBe(264)
  expect(countOf('picture')).toBe(22)
  expect(countOf('spectrum')).toBe(18)
})

test('a question saved by a past meeting counts as a play of its card, unless it was retired', () => {
  expect(legacyIcebreakerQuestions).toHaveLength(254)
  legacyIcebreakerQuestions.forEach((text) => {
    const cardId = getIcebreakerCardIdForQuestion(toStoredIcebreakerQuestion(text))
    if (retiredQuestions.includes(text)) {
      expect(cardId).toBeNull()
    } else {
      expect(cardId).not.toBeNull()
    }
  })
})

test('a question matches its card in every format meetings have saved it in', () => {
  const cardId = getIcebreakerCardIdForQuestion(
    toStoredIcebreakerQuestion('What’s something you’re worried about?')
  )
  expect(cardId).not.toBeNull()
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
  expect(getIcebreakerCardIdForQuestion(undefined)).toBeNull()
  expect(getIcebreakerCardIdForQuestion('')).toBeNull()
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
  ICEBREAKER_DECK.forEach(({kind, spectrum}) => {
    expect(!!spectrum).toBe(kind === 'spectrum')
    if (!spectrum) return
    spectrum.ends.forEach(({label, description}) => {
      expect(label.length).toBeGreaterThan(0)
      expect(label.length).toBeLessThanOrEqual(24)
      expect(description.length).toBeGreaterThan(label.length)
      expect(description.length).toBeLessThanOrEqual(48)
    })
  })
})

test('every spectrum has a picture of its own', () => {
  const pictures = ICEBREAKER_DECK.flatMap(({spectrum}) => (spectrum ? [spectrum.picture] : []))
  expect(new Set(pictures).size).toBe(pictures.length)
})
