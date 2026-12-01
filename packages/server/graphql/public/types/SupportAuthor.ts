import type {SupportAuthorResolvers} from '../resolverTypes'

const SupportAuthor: SupportAuthorResolvers = {
  email: async ({userId}, _args, {dataLoader}) => {
    const user = await dataLoader.get('users').loadNonNull(userId)
    return user.email
  },
  orgRole: async ({orgId, userId}, _args, {dataLoader}) => {
    const organizationUser = await dataLoader
      .get('organizationUsersByUserIdOrgId')
      .load({orgId, userId})
    return organizationUser?.role ?? null
  }
}

export default SupportAuthor
