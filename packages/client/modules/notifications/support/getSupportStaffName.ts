interface SupportMember {
  name: string
  isStaff: boolean
}

const getSupportStaffName = (members: readonly SupportMember[]) =>
  members.filter(({isStaff}) => isStaff).at(-1)?.name ?? null

export default getSupportStaffName
