import type {PreloadedQuery} from 'react-relay'
import type {ProviderListQuery} from '../../../../__generated__/ProviderListQuery.graphql'
import ProviderList from '../ProviderList/ProviderList'

interface Props {
  queryRef: PreloadedQuery<ProviderListQuery>
  teamId: string
}

const TeamDashIntegrationsTab = (props: Props) => {
  const {queryRef, teamId} = props
  return (
    <div className='flex w-full flex-wrap px-4'>
      <div className='m-0'>
        <div className='flex flex-col items-center px-4 py-0'>
          <ProviderList queryRef={queryRef} teamId={teamId} />
        </div>
      </div>
    </div>
  )
}
export default TeamDashIntegrationsTab
