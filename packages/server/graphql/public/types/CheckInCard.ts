import type {CheckInCardResolvers} from '../resolverTypes'

const CheckInCard: CheckInCardResolvers = {
  spectrumPicture: ({spectrum}) => spectrum?.picture ?? null,
  spectrumEnds: ({spectrum}) => (spectrum?.ends ? [...spectrum.ends] : null)
}

export default CheckInCard
