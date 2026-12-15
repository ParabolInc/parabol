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

// Every column gets one of the team's cards, and the viewer's own lands in the first
export const getDemoRetroCards = (columns: readonly DemoRetroColumn[]): DemoRetroCard[] =>
  columns.flatMap(({id, color}, idx) => {
    const text = DEMO_RETRO.cards[idx % DEMO_RETRO.cards.length]!
    return [{id: `${id}:team`, text, color}]
  })
