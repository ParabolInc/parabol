const getSelectedSupportThreadId = (searchStr: string) =>
  new URLSearchParams(searchStr).get('thread') || null

export default getSelectedSupportThreadId
