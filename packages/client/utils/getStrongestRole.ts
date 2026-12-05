import type {usePageViewerAccess_page$data} from '../__generated__/usePageViewerAccess_page.graphql'
import {hasMinPageRole} from '../shared/hasMinPageRole'

type PageAccess = NonNullable<usePageViewerAccess_page$data['access']>

const getStrongestRole = ({viewer, public: publicRole}: PageAccess) => {
  if (viewer && publicRole) return hasMinPageRole(publicRole, viewer) ? viewer : publicRole
  if (viewer || publicRole) return viewer || publicRole
  return viewer === null && publicRole === null ? null : undefined
}

export default getStrongestRole
