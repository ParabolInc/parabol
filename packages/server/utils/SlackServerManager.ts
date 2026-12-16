import {fetch} from '@whatwg-node/fetch'
import SlackManager from 'parabol-client/utils/SlackManager'

class SlackServerManager extends SlackManager {
  fetch = fetch
}

export default SlackServerManager
