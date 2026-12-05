import type {PageRoleEnum} from '../__generated__/useUpdatePageAccessMutation.graphql'
import {hasMinPageRole} from '../shared/hasMinPageRole'

interface PageAccess {
  viewer: PageRoleEnum | null | undefined
  public: PageRoleEnum | null | undefined
}

const getStrongestRole = ({viewer, public: publicRole}: PageAccess) => {
  if (viewer && publicRole) return hasMinPageRole(publicRole, viewer) ? viewer : publicRole
  if (viewer || publicRole) return viewer || publicRole
  return viewer === null && publicRole === null ? null : undefined
}

export default getStrongestRole
