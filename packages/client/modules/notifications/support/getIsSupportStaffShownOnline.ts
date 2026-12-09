const getIsSupportStaffShownOnline = (
  isStaffOnline: boolean,
  typingAuthors: readonly {isStaff: boolean}[],
  staffName: string | null
) => (isStaffOnline || typingAuthors.some(({isStaff}) => isStaff)) && staffName !== null

export default getIsSupportStaffShownOnline
