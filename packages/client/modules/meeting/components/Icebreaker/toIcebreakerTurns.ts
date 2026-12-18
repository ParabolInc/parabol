import type {IcebreakerPhaseFrag$data} from '../../../../__generated__/IcebreakerPhaseFrag.graphql'
import type {IcebreakerTurn} from './IcebreakerTurn'

const toIcebreakerTurns = (stages: IcebreakerPhaseFrag$data['stages']): IcebreakerTurn[] =>
  stages.map(({id, isComplete, hasResponse, response, teamMember: {user}}) => ({
    stageId: id,
    userId: user.id,
    preferredName: user.preferredName,
    picture: user.picture,
    isComplete,
    hasResponse,
    responseText: response?.text ?? null,
    spectrumPosition: response?.spectrumPosition ?? null,
    gifUrl: response?.gifUrl ?? null
  }))

export default toIcebreakerTurns
