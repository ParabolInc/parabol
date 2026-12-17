import {CipherId} from '../../../utils/CipherId'
import type {IcebreakerResponseResolvers} from '../resolverTypes'

const IcebreakerResponse: IcebreakerResponseResolvers = {
  id: ({id}) => CipherId.toClient(id, 'icebreakerResponse'),
  gif: ({gifId, gifUrl, gifWidth, gifHeight, gifSearch}) => {
    if (!gifId || !gifUrl) return null
    return {
      url: gifUrl,
      width: gifWidth,
      height: gifHeight,
      search: gifSearch ?? ''
    }
  }
}

export default IcebreakerResponse
