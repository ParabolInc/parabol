import {lazy, Suspense} from 'react'
import ErrorBoundary from '../../../components/ErrorBoundary'

const PagePreviewExcerpt = lazy(
  () => import(/* webpackChunkName: 'PagePreviewExcerpt' */ './PagePreviewExcerpt')
)

interface Props {
  markdown: string
}

const hasTextUnderTitle = (markdown: string) => {
  const titleEnd = markdown.indexOf('\n')
  return titleEnd !== -1 && markdown.slice(titleEnd).trim() !== ''
}

const PageContentExcerpt = ({markdown}: Props) => {
  if (!hasTextUnderTitle(markdown)) return null
  return (
    <ErrorBoundary fallback={() => null}>
      <Suspense fallback={<div className='mt-2 h-[22px]' />}>
        <PagePreviewExcerpt markdown={markdown} />
      </Suspense>
    </ErrorBoundary>
  )
}

export default PageContentExcerpt
