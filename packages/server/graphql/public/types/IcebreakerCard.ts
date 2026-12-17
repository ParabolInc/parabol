import type {IcebreakerCardResolvers} from '../resolverTypes'

const IcebreakerCard: IcebreakerCardResolvers = {
  spectrumPicture: ({spectrum}) => spectrum?.picture ?? null,
  spectrumEnds: ({spectrum}) => (spectrum ? [...spectrum.ends] : null)
}

export default IcebreakerCard
