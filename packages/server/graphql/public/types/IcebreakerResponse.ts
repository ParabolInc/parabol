import {CipherId} from '../../../utils/CipherId'
import type {IcebreakerResponseResolvers} from '../resolverTypes'

const IcebreakerResponse: IcebreakerResponseResolvers = {
  id: ({id}) => CipherId.toClient(id, 'icebreakerResponse'),
  gif: ({gifId, gifUrl, gifWidth, gifHeight}) =>
    gifId && gifUrl ? {url: gifUrl, width: gifWidth, height: gifHeight} : null
}

export default IcebreakerResponse
