import type {IcebreakerPhaseFrag$data} from '../../../../__generated__/IcebreakerPhaseFrag.graphql'
import type {IcebreakerTurn} from './IcebreakerTurn'

const toIcebreakerTurns = (stages: IcebreakerPhaseFrag$data['stages']): IcebreakerTurn[] =>
  stages.map(({id, isComplete, hasResponse, response, teamMember: {user}}) => ({
    stageId: id,
    userId: user.id,
    preferredName: user.preferredName,
    picture: user.picture,
    isComplete,
    hasResponse: hasResponse ?? false,
    responseText: response?.text ?? null,
    spectrumPosition: response?.spectrumPosition ?? null,
    gif: response?.gif
      ? {
          url: response.gif.url,
          width: response.gif.width ?? null,
          height: response.gif.height ?? null
        }
      : null
  }))

export default toIcebreakerTurns
