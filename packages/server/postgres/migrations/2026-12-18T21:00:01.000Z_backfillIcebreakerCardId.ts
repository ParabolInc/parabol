import {type Kysely, sql} from 'kysely'

// Meetings from before the deck saved only the question's words, as DraftJS (before Dec 2024) or
// TipTap JSON. Point each one at its card so a team's history is read by id alone. They asked a plain
// question, so the phase keeps that kind even when its card is now a picture or spectrum.
// Keep this out of the migration that makes the Icebreaker tables: in the same transaction, the
// foreign keys they add would lock every write to NewMeeting and User until this backfill commits.

const cardIdsByOlderWording: Record<string, string> = {
  'If you could get advice from anyone in the world today, whom would you ask, and what?': 'q014',
  'If you could be fluent in another language instantly, which would you choose, and why?': 'q098',
  'What’s an adventurous thing you’ve done?': 'q148',
  'What’s a food that always reminds you of childhood?': 'q201',
  'What do your family think you do for work?': 'q209',
  'What do your parents think you do for work?': 'q209',
  'Which do you prefer, oceans or mountains? Why?': 's16'
}

const BATCH_SIZE = 5000

const textOfContent = (node: unknown): string => {
  if (!node || typeof node !== 'object') return ''
  const {text, content, blocks} = node as {text?: unknown; content?: unknown; blocks?: unknown}
  if (typeof text === 'string') return text
  const children = Array.isArray(content) ? content : Array.isArray(blocks) ? blocks : []
  return children.map(textOfContent).join(' ')
}

const getQuestionText = (storedQuestion: string) => {
  try {
    return textOfContent(JSON.parse(storedQuestion))
  } catch {
    return storedQuestion
  }
}

const normalizeQuestion = (text: string) =>
  text
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ')
    .replace(/[\s?.!]+$/, '')
    .trim()

interface UnstampedCheckInPhase {
  meetingId: string
  phaseIndex: number
  checkInQuestion: string | null
}

export async function up(db: Kysely<any>): Promise<void> {
  const deck = await db.selectFrom('IcebreakerCard').select(['id', 'text']).execute()
  const cardIdsByQuestion = new Map<string, string>()
  for (const {id, text} of deck) cardIdsByQuestion.set(normalizeQuestion(text), id)
  for (const [wording, id] of Object.entries(cardIdsByOlderWording)) {
    cardIdsByQuestion.set(normalizeQuestion(wording), id)
  }

  let lastMeetingId = ''
  while (true) {
    const {rows: phases} = await sql<UnstampedCheckInPhase>`
      SELECT m.id AS "meetingId", p.ordinality - 1 AS "phaseIndex", p.phase->>'checkInQuestion' AS "checkInQuestion"
      FROM "NewMeeting" m
      CROSS JOIN LATERAL jsonb_array_elements(m.phases) WITH ORDINALITY AS p(phase, ordinality)
      WHERE m.id > ${lastMeetingId}
        AND p.phase->>'phaseType' = 'checkin'
        AND NOT p.phase ? 'icebreakerCardId'
      ORDER BY m.id
      LIMIT ${BATCH_SIZE}
    `.execute(db)
    if (phases.length === 0) break
    lastMeetingId = phases.at(-1)!.meetingId
    const stampedPhases = phases.flatMap(({meetingId, phaseIndex, checkInQuestion}) => {
      const cardId =
        checkInQuestion &&
        cardIdsByQuestion.get(normalizeQuestion(getQuestionText(checkInQuestion)))
      return cardId ? [sql`(${meetingId}, ${String(phaseIndex)}, ${cardId})`] : []
    })
    if (stampedPhases.length === 0) continue
    await sql`
      UPDATE "NewMeeting" m
      SET phases = jsonb_set(
        m.phases,
        ARRAY[v."phaseIndex"],
        m.phases->(v."phaseIndex"::int) || jsonb_build_object('icebreakerCardId', v."cardId", 'icebreakerKind', 'question')
      )
      FROM (VALUES ${sql.join(stampedPhases)}) AS v("meetingId", "phaseIndex", "cardId")
      WHERE m.id = v."meetingId"
    `.execute(db)
  }
}

export async function down(db: Kysely<any>): Promise<void> {
  // only the backfill leaves a card id and a kind together: a dealt card clears the phase's kind
  await sql`
    UPDATE "NewMeeting" m
    SET phases = (
      SELECT jsonb_agg(
        CASE WHEN p.phase->>'phaseType' = 'checkin' AND p.phase->>'icebreakerCardId' IS NOT NULL AND p.phase->>'icebreakerKind' = 'question'
          THEN p.phase - 'icebreakerCardId' - 'icebreakerKind'
          ELSE p.phase
        END ORDER BY p.ordinality
      )
      FROM jsonb_array_elements(m.phases) WITH ORDINALITY AS p(phase, ordinality)
    )
    WHERE m.phases @> '[{"phaseType": "checkin", "icebreakerKind": "question"}]'
  `.execute(db)
}
