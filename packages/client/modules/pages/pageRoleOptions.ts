import type {PageRoleEnum} from '../../__generated__/useUpdatePageAccessMutation.graphql'

const pageRoleOptions: ReadonlyArray<{
  value: PageRoleEnum
  label: string
  description?: string
}> = [
  {
    value: 'owner',
    label: 'Full access',
    description: 'Share, edit, and comment'
  },
  {
    value: 'editor',
    label: 'Can edit',
    description: 'Edit and comment'
  },
  {
    value: 'commenter',
    label: 'Can comment'
  },
  {
    value: 'viewer',
    label: 'Can view'
  }
]

export default pageRoleOptions
