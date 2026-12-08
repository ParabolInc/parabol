import {lazy, Suspense} from 'react'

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
    <Suspense fallback={<div className='mt-2 h-[22px]' />}>
      <PagePreviewExcerpt markdown={markdown} />
    </Suspense>
  )
}

export default PageContentExcerpt
