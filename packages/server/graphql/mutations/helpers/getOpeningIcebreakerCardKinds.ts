import type {IcebreakerCardKind} from '../../../postgres/types'

// picture cards are answered by searching Klipy, so a server without it deals none
export const isGifSearchAvailable = () =>
  (process.env.GIF_PROVIDER || 'klipy') === 'klipy' && !!process.env.GIF_SECRET

// a meeting opens with any kind of card the Icebreaker can show
export const getOpeningIcebreakerCardKinds = (): IcebreakerCardKind[] =>
  isGifSearchAvailable() ? ['question', 'spectrum', 'picture'] : ['question', 'spectrum']
