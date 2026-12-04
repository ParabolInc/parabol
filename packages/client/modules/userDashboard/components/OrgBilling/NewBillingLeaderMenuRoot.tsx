import newBillingLeaderMenuQuery, {
  type NewBillingLeaderMenuQuery
} from '../../../../__generated__/NewBillingLeaderMenuQuery.graphql'
import useQueryLoaderNow from '../../../../hooks/useQueryLoaderNow'
import NewBillingLeaderMenu from './NewBillingLeaderMenu'

interface Props {
  orgId: string
}

const NewBillingLeaderMenuRoot = (props: Props) => {
  const {orgId} = props
  const queryRef = useQueryLoaderNow<NewBillingLeaderMenuQuery>(newBillingLeaderMenuQuery, {orgId})
  if (!queryRef) return null
  return <NewBillingLeaderMenu orgId={orgId} queryRef={queryRef} />
}

export default NewBillingLeaderMenuRoot
