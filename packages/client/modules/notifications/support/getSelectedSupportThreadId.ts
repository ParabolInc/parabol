const getSelectedSupportThreadId = (searchStr: string) =>
  new URLSearchParams(searchStr).get('supportThread') || null

export default getSelectedSupportThreadId
