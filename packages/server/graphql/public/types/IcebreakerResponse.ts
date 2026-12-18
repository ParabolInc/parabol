import {CipherId} from '../../../utils/CipherId'
import type {IcebreakerResponseResolvers} from '../resolverTypes'

const IcebreakerResponse: IcebreakerResponseResolvers = {
  id: ({id}) => CipherId.toClient(id, 'icebreakerResponse')
}

export default IcebreakerResponse
