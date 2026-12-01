import {sql} from 'kysely'
import {containsPattern} from '../postgres/containsPattern'

export const SUPPORT_INBOX_SEARCH_LIMIT = 100

export const normalizeSupportInboxSearch = (search: string | null | undefined): string | null => {
  const term = (search ?? '').replaceAll('\u0000', '').trim().slice(0, SUPPORT_INBOX_SEARCH_LIMIT)
  return term || null
}

export const isWaitingOnStaff = sql<boolean>`COALESCE((
  SELECT "SupportThreadMember"."isStaff" IS NOT TRUE
  FROM "SupportMessage"
  LEFT JOIN "SupportThreadMember"
    ON "SupportThreadMember"."threadId" = "SupportMessage"."threadId"
    AND "SupportThreadMember"."userId" = "SupportMessage"."createdBy"
  WHERE "SupportMessage"."threadId" = "SupportThread"."id"
    AND "SupportMessage"."isInternal" = false
  ORDER BY "SupportMessage"."createdAt" DESC, "SupportMessage"."id" DESC
  LIMIT 1
), false)`

export const matchesSupportInboxSearch = (term: string) => {
  const pattern = containsPattern(term)
  return sql<boolean>`(
    "SupportThread"."subject" ILIKE ${pattern}
    OR "SupportThread"."orgId" = ${term}
    OR (
      SELECT "Organization"."name" FROM "Organization"
      WHERE "Organization"."id" = "SupportThread"."orgId"
    ) ILIKE ${pattern}
    OR EXISTS (
      SELECT 1 FROM "SupportThreadMember"
      WHERE "SupportThreadMember"."threadId" = "SupportThread"."id"
        AND (
          SELECT concat_ws(' ', "User"."email", "User"."preferredName") FROM "User"
          WHERE "User"."id" = "SupportThreadMember"."userId"
        ) ILIKE ${pattern}
    )
  )`
}
