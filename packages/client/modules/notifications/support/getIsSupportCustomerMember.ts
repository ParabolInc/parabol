interface SupportMember {
  userId?: string | null
  isStaff: boolean
}

const getIsSupportCustomerMember = (members: readonly SupportMember[], viewerId: string) =>
  members.some(({userId, isStaff}) => !isStaff && userId === viewerId)

export default getIsSupportCustomerMember
