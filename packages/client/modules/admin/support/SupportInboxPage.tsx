import {Outlet, useMatchRoute} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import {type PreloadedQuery, usePreloadedQuery} from 'react-relay'
import type {SupportInboxPageQuery} from '../../../__generated__/SupportInboxPageQuery.graphql'
import {Button} from '../../../ui/Button/Button'
import {cn} from '../../../ui/cn'
import {useDialogState} from '../../../ui/Dialog/useDialogState'
import NewSupportThreadDialog from './NewSupportThreadDialog'
import StaffSupportHeader from './StaffSupportHeader'
import SupportInboxList from './SupportInboxList'
import SupportInboxTabs from './SupportInboxTabs'

interface Props {
  queryRef: PreloadedQuery<SupportInboxPageQuery>
}

const query = graphql`
  query SupportInboxPageQuery(
    $filter: SupportInboxFilterEnum!
    $search: String
    $first: PositiveInt!
    $after: String
  ) {
    ...SupportInboxList_query
    viewer {
      id
      highestTier
      supportInbox {
        ...SupportInboxTabs_inbox
      }
    }
  }
`

const SupportInboxPage = ({queryRef}: Props) => {
  const data = usePreloadedQuery<SupportInboxPageQuery>(query, queryRef)
  const {id: viewerId, highestTier, supportInbox} = data.viewer
  const {filter, search} = queryRef.variables
  const matchRoute = useMatchRoute()
  const isThreadOpen = !!matchRoute({to: '/admin/support/$threadId'})
  const newThreadDialog = useDialogState()
  return (
    <div className='flex h-dvh flex-col bg-surface-well'>
      <StaffSupportHeader />
      <div className='flex min-h-0 flex-1'>
        <section
          aria-label='Inbox'
          className={cn(
            'min-h-0 w-full flex-col border-hairline bg-surface-card md:flex md:w-90 md:shrink-0 md:border-r',
            isThreadOpen ? 'hidden' : 'flex'
          )}
        >
          <div className='flex items-start gap-3 px-4 pt-4 pb-2'>
            <div className='min-w-0 flex-1'>
              <h2 className='m-0 font-semibold text-base text-fg-primary'>Inbox</h2>
              <p className='m-0 text-fg-secondary text-sm'>Shared by all Parabol staff</p>
            </div>
            <Button variant='outline' size='sm' onClick={newThreadDialog.open}>
              New thread
            </Button>
          </div>
          {supportInbox && <SupportInboxTabs inbox={supportInbox} filter={filter} />}
          <SupportInboxList
            key={`${filter}:${search ?? ''}`}
            query={data}
            filter={filter}
            search={search ?? null}
          />
        </section>
        <div
          className={cn(
            'min-h-0 min-w-0 flex-1 flex-col bg-surface-card md:flex',
            isThreadOpen ? 'flex' : 'hidden'
          )}
        >
          <Outlet />
        </div>
      </div>
      <NewSupportThreadDialog
        isOpen={newThreadDialog.isOpen}
        onClose={newThreadDialog.close}
        viewerId={viewerId}
        highestTier={highestTier}
      />
    </div>
  )
}

export default SupportInboxPage
