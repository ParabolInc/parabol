const getSelectedWhatsNewEntryId = (searchStr: string) =>
  new URLSearchParams(searchStr).get('whatsNew') || null

export default getSelectedWhatsNewEntryId
