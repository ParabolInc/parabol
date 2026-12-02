import graphql from 'babel-plugin-relay/macro'
import {useEffect} from 'react'
import {type PreloadedQuery, usePreloadedQuery} from 'react-relay'
import type {NewSupportThreadOrgPreviewQuery} from '../../../__generated__/NewSupportThreadOrgPreviewQuery.graphql'
import TierTag from '../../../components/Tag/TierTag'
import formatNameList from '../../../utils/formatNameList'

interface Props {
  queryRef: PreloadedQuery<NewSupportThreadOrgPreviewQuery>
  onReadyChange: (isReady: boolean) => void
}

const query = graphql`
  query NewSupportThreadOrgPreviewQuery($orgId: ID!) {
    viewer {
      id
      organization(orgId: $orgId) {
        id
        name
        tier
        billingTier
        billingLeaders {
          user {
            id
            preferredName
          }
        }
      }
    }
  }
`

const NewSupportThreadOrgPreview = ({queryRef, onReadyChange}: Props) => {
  const data = usePreloadedQuery<NewSupportThreadOrgPreviewQuery>(query, queryRef)
  const {id: viewerId, organization} = data.viewer
  const recipientNames =
    organization?.billingLeaders
      .filter(({user}) => user.id !== viewerId)
      .map(({user}) => user.preferredName) ?? []
  const isReady = recipientNames.length > 0
  useEffect(() => {
    onReadyChange(isReady)
  }, [organization?.id, isReady])
  if (!organization) return null
  const {name, tier, billingTier} = organization
  return (
    <div className='flex flex-col gap-1 text-fg-secondary text-sm'>
      <div className='flex items-center'>
        <span className='wrap-anywhere'>{name}</span>
        <TierTag tier={tier} billingTier={billingTier} className='shrink-0' />
      </div>
      <p className='wrap-anywhere m-0'>
        {isReady
          ? `Goes to every billing leader: ${formatNameList(recipientNames)}`
          : `${name} has no billing leaders to write to.`}
      </p>
    </div>
  )
}

export default NewSupportThreadOrgPreview
