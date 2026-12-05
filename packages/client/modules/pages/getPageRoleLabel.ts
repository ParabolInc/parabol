import type {PageRoleEnum} from '../../__generated__/useUpdatePageAccessMutation.graphql'
import {pageRoleOptions} from './pageRoleOptions'

export const getPageRoleLabel = (role: PageRoleEnum) =>
  pageRoleOptions.find(({value}) => value === role)!.label
