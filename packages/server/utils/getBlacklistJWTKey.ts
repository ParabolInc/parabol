export const getBlacklistJWTKey = (userId: string) => `jwt:${userId}`
export const getBlacklistJWTSessionKey = (jti: string) => `jwt:jti:${jti}`
export const getLostTeamKey = (userId: string, teamId: string) => `jwt:team:${userId}:${teamId}`
