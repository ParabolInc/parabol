import {DEMO_RETRO} from './demoSampleData'

export interface DemoRetroColumn {
  id: string
  question: string
  description: string
  color: string
}

export interface DemoRetroCard {
  id: string
  text: string
  color: string
}

export const getDemoRetroCards = (columns: readonly DemoRetroColumn[]): DemoRetroCard[] =>
  columns.flatMap(({id, color}, idx) => {
    const text = DEMO_RETRO.cards[idx % DEMO_RETRO.cards.length]!
    return [{id: `${id}:team`, text, color}]
  })
