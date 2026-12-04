const getSessionStartedAt = ({iat, auth_time}: {iat: number; auth_time?: number}) =>
  auth_time ?? iat

export default getSessionStartedAt
