import {getNewDataLoader} from '../../dataloader/getNewDataLoader'
import getKysely from '../../postgres/getKysely'
import {selectIcebreakerCards} from '../../postgres/select'
import type {IcebreakerCard} from '../../postgres/types'
import type {CheckInPhase} from '../../postgres/types/NewMeetingPhase'
import {isSameIcebreakerQuestion, toStoredIcebreakerQuestion} from '../dealIcebreakerCard'
import {getIcebreakerKind} from '../icebreakerRound'

let deck: IcebreakerCard[]

beforeAll(async () => {
  deck = await selectIcebreakerCards().execute()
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

test('a question matches itself in every format meetings have saved it in', () => {
  const tipTap = toStoredIcebreakerQuestion('What’s something you’re worried about?')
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
  expect(isSameIcebreakerQuestion(draftJs, tipTap)).toBe(true)
  expect(isSameIcebreakerQuestion(tipTapWithAttrs, tipTap)).toBe(true)
  expect(isSameIcebreakerQuestion('What’s something you’re worried about?', tipTap)).toBe(true)
  expect(isSameIcebreakerQuestion('What’s your guilty pleasure right now?', tipTap)).toBe(false)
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

test('a meeting from before the deck stays a plain question when its card is now a spectrum', async () => {
  const dataLoader = getNewDataLoader('test')
  const phase: CheckInPhase = {
    id: 'checkin',
    phaseType: 'checkin',
    stages: [
      {
        id: 'stage',
        phaseType: 'checkin',
        teamMemberId: 'teamMember',
        isComplete: true,
        isNavigable: true,
        isNavigableByFacilitator: true,
        viewCount: 0
      }
    ],
    checkInGreeting: {content: 'Hola', language: 'Spanish'},
    checkInQuestion: toStoredIcebreakerQuestion('Which do you prefer, oceans or mountains? Why?'),
    icebreakerCardId: 's16'
  }
  expect(await getIcebreakerKind(phase, dataLoader)).toBe('spectrum')
  expect(await getIcebreakerKind({...phase, icebreakerKind: 'question'}, dataLoader)).toBe(
    'question'
  )
})
