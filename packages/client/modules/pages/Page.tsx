import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {Page_page$key} from '../../__generated__/Page_page.graphql'
import type {Page_viewer$key} from '../../__generated__/Page_viewer.graphql'
import useDocumentTitle from '../../hooks/useDocumentTitle'
import {usePageProvider} from '../../hooks/usePageProvider'
import {cn} from '../../ui/cn'
import {DatabaseEditor} from './DatabaseEditor'
import {PageEditor} from './PageEditor'
import {PageHeader} from './PageHeader'
import {PageHeaderPublic} from './PageHeaderPublic'
import {PageNoAccess} from './PageNoAccess'
import {useIsPageStreaming} from './useEditablePage'
import {usePrintShortcut} from './usePrintShortcut'

interface Props {
  viewerRef: Page_viewer$key | null
  pageRef: Page_page$key
  isPublic?: boolean
}

export const Page = (props: Props) => {
  const {viewerRef, pageRef, isPublic} = props
  const viewer =
    useFragment(
      graphql`
      fragment Page_viewer on User {
        id
        organizations {
          hasConfluenceExport: featureFlag(featureName: "ConfluenceExport")
        }
        ...useTipTapPageEditor_viewer
        ...useTipTapDatabaseEditor_viewer
      }
    `,
      viewerRef
    ) ?? null
  const page = useFragment(
    graphql`
      fragment Page_page on Page {
        ...PageHeader_page
        id
        title
        ancestorIds
        isDatabase
        # loads the viewer's access to each linked page for usePageViewerAccess
        linkedPages {
          id
          ...usePageViewerAccess_page
        }
      }
    `,
    pageRef
  )

  const {id: pageId, isDatabase, title} = page
  const showConfluenceExport = !!viewer?.organizations.some((org) => org.hasConfluenceExport)
  const documentTitle = title || 'Untitled'
  useDocumentTitle(`${documentTitle} | Parabol`, documentTitle)
  const {provider, synced, isDenied} = usePageProvider(pageId)
  const isPageGenerating = useIsPageStreaming(provider)
  usePrintShortcut()
  if (isDenied) return <PageNoAccess pageId={pageId} />
  // The editor is conditionally loaded only after syncing so the forced schema is not injected before
  // The yjs document loads
  return (
    <div
      data-page-surface
      className='@container/page relative flex flex-col items-center bg-surface-document'
    >
      {isPublic ? (
        <PageHeaderPublic />
      ) : (
        <PageHeader
          pageRef={page}
          showConfluenceExport={showConfluenceExport}
          isPageGenerating={isPageGenerating}
        />
      )}
      <div
        className={cn(
          'relative flex min-h-screen w-full justify-center bg-surface-document pt-28 pb-10 print:pt-0 print:caret-transparent',
          isDatabase ? 'max-w-9/10' : 'max-w-3xl'
        )}
      >
        {synced &&
          (isDatabase ? (
            <DatabaseEditor viewerRef={viewer} provider={provider} />
          ) : (
            <PageEditor viewerRef={viewer} provider={provider} pageId={pageId} />
          ))}
      </div>
    </div>
  )
}

export default Page
