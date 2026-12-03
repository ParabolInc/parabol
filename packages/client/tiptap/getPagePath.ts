import {GQLID} from '../utils/GQLID'
import {getPageSlug} from './getPageSlug'

const getPagePath = (id: string, title: string | null | undefined) => {
  const [pageCode] = GQLID.fromKey(id)
  return {pageCode: Number(pageCode), path: `/pages/${getPageSlug(Number(pageCode), title)}`}
}

export default getPagePath
