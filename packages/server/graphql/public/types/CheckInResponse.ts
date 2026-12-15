import {getUserId} from '../../../utils/authorization'
import {CipherId} from '../../../utils/CipherId'
import type {CheckInResponseResolvers} from '../resolverTypes'

const CheckInResponse: CheckInResponseResolvers = {
  id: ({id}) => CipherId.toClient(id, 'checkInResponse'),
  notes: ({notes, userId}, _args, {authToken}) => (userId === getUserId(authToken) ? notes : null),
  gif: ({gifId, gifUrl, gifWidth, gifHeight, gifSearch}) => {
    if (!gifId || !gifUrl) return null
    return {
      id: gifId,
      url: gifUrl,
      width: gifWidth ?? 0,
      height: gifHeight ?? 0,
      search: gifSearch ?? ''
    }
  }
}

export default CheckInResponse
