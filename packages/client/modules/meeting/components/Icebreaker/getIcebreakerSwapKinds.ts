import type {IcebreakerCardKind} from './icebreakerCardKinds'

// a picture is found by searching Klipy, so a server without it offers no Picture swap
const getIcebreakerSwapKinds = (): IcebreakerCardKind[] =>
  window.__ACTION__?.GIF_PROVIDER === 'klipy'
    ? ['picture', 'spectrum', 'question']
    : ['spectrum', 'question']

export default getIcebreakerSwapKinds
