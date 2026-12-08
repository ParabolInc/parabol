import {Loader} from '../../../utils/relay/renderLoader'
import centredPaneMessageClassName from './centredPaneMessageClassName'

const CentredPaneLoader = () => (
  <div className={centredPaneMessageClassName}>
    <Loader />
  </div>
)

export default CentredPaneLoader
