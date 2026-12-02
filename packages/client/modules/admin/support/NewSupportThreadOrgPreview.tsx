import graphql from 'babel-plugin-relay/macro'
import {useEffect} from 'react'
import {type PreloadedQuery, usePreloadedQuery} from 'react-relay'
import type {NewSupportThreadOrgPreviewQuery} from '../../../__generated__/NewSupportThreadOrgPreviewQuery.graphql'
import getSupportTierLabel from './getSupportTierLabel'

const nameListFormatter = new Intl.ListFormat('en', {style: 'long', type: 'conjunction'})

interface Props {
  queryRef: PreloadedQuery<NewSupportThreadOrgPreviewQuery>
  onReadyChange: (isReady: boolean) => void
}

const query = graphql`
  query NewSupportThreadOrgPreviewQuery($orgId: ID!) {
    viewer {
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
  const {organization} = data.viewer
  const billingLeaderNames = organization?.billingLeaders.map(({user}) => user.preferredName) ?? []
  const isReady = billingLeaderNames.length > 0
  useEffect(() => {
    onReadyChange(isReady)
  }, [organization?.id, isReady])
  if (!organization) return null
  const {name, tier, billingTier} = organization
  return (
    <div className='flex flex-col gap-1 text-fg-secondary text-sm'>
      <p className='wrap-anywhere m-0'>{`${name} · ${getSupportTierLabel({tier, billingTier})}`}</p>
      <p className='wrap-anywhere m-0'>
        {isReady
          ? `Goes to every billing leader: ${nameListFormatter.format(billingLeaderNames)}`
          : `${name} has no billing leaders to write to.`}
      </p>
    </div>
  )
}

export default NewSupportThreadOrgPreview
