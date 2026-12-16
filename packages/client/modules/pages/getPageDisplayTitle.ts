const getPageDisplayTitle = (title: string | null | undefined, isSyncedBlock: boolean) =>
  title || (isSyncedBlock ? 'Synced block' : '<Untitled>')

export default getPageDisplayTitle
