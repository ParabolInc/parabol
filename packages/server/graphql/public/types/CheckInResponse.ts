import {CipherId} from '../../../utils/CipherId'
import type {CheckInResponseResolvers} from '../resolverTypes'

const CheckInResponse: CheckInResponseResolvers = {
  id: ({id}) => CipherId.toClient(id, 'checkInResponse'),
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

export default CheckInResponse
