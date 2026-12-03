const getStandupResponseHref = (meetingId: string, responseId: string) =>
  `/meet/${meetingId}/responses?responseId=${encodeURIComponent(responseId)}`

export default getStandupResponseHref
