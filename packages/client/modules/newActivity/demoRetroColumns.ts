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

// Every column's cards once Group shows everyone's: mine leads the first column, and the
// teammates' cards are dealt across the columns
export const getDemoRetroColumnCards = (columns: readonly DemoRetroColumn[]): DemoRetroCard[][] =>
  columns.map(({id, color}, columnIdx) => {
    const teamCards = DEMO_RETRO.cards
      .filter((_, cardIdx) => cardIdx % columns.length === columnIdx)
      .map((text, cardIdx) => ({id: `${id}:team${cardIdx}`, text, color}))
    return columnIdx === 0 ? [{id: 'mine', text: DEMO_RETRO.mine, color}, ...teamCards] : teamCards
  })
