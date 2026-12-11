# `Embedder`

This service builds embedding vectors for semantic search and for other AI/ML
use cases. It does so by:

1. Homogenizes different types of data into a single `EmbeddingsMetadata` table
2. Each new row in `EmbeddingsMetadata` creates a new row in `EmbeddingsJobQueue` for the active model
3. Uses PG to pick a job from the queue and sets the job from `queued` -> `embedding`,
   then `embedding` -> [deleting the `EmbeddingJobQueue` row]
4. Embedding involves creating a `fullText` from the work item and then a vector from that `fullText`
5. New jobs to add metadata are sent via valkey streams from the GQL Executor
6. If embedding fails, the application increments the `retryCount` and increases the `retryAfter` if a retry is desired
7. If a job gets stalled, a process that runs every 5 minutes will look for jobs older than 5 minutes and reset them to `queued`
8. A page job waits until 20 seconds after the page's last save (`runAfter`). Each save pushes it back, so a page is embedded once its edits settle, but it becomes due no later than 2 minutes after the job was queued or last started, so a page someone keeps typing in is still embedded while they type. Jobs that are due still run in priority order. A save that lands while the page is being embedded queues the job again when it finishes. If that run fails instead, the page waits for its next save
9. Each page job logs `embedPage <pageId>: embedded <n> of <m> chunks, <tokens> tokens, <ms> ms`, and the service logs `Tokens per second` next to `Jobs per second` whenever either rate changes (it checks every 10 seconds)

## Prerequisites

The Embedder service depends on pgvector being available in Postgres.

The predeploy script checks for an environment variable
`POSTGRES_USE_PGVECTOR=true` to enable this extension in production.

## Configuration

The Embedder service takes no arguments and is controlled by the following
environment variables, here given with example configuration:

- `AI_EMBEDDER_WORKERS`: How many workers should simultaneously pick jobs from the queue. If less than 1, disabled.

`AI_EMBEDDER_WORKERS='1'`

- `AI_EMBEDDING_MODELS`: JSON configuration for which embedding models
  are enabled. Each model in the array will be instantiated by
  `ai_models/ModelManager`. Each model instance will have its own
  database table created for it (if it does not exist already) used
  to store calculated vectors. See `ai_models/ModelManager` for
  which configurations are supported.

  See .env.example

- `AI_GENERATION_MODELS`: JSON configuration for which AI generation
  models (i.e. GPTS are enabled). These models are used for summarization
  text to be embedded by an embedding model if the text length would be
  greater than the context window of the embedding model. Each model in
  the array will be instantiated by `ai_models/ModelManager`.
  See `ai_models/ModelManager` for which configurations are supported.

  See .env.example

## Embedding models

`ai_models/modelIdDefinitions` holds each model's settings: its tables, its
prompts, and its cut-offs for page search, template search, Related
Discussions and Similar Wording. A cut-off only means something for the model it
was tuned on, so a new model brings its own.

A model's id identifies its weights and vector settings, independently of the API route
used to reach it. For TEI it is the Hugging Face id of the weights. To rename one,
keep its old id in `formerModelIds`, since an instance's `AI_EMBEDDING_MODELS` and
the jobs already queued may still use it, and rename it in the queue with a
migration.

The first entry in `AI_EMBEDDING_MODELS` is the active model. Searches read its
vectors. New content is queued for every listed model, the later ones behind live work,
so each keeps up while it fills and after a swap.

The vector tables share a schema. Type generation uses Harrier's tables when
Harrier is configured and OpenAI's when it is the only model. Use the default
Harrier configuration to reproduce CI's generated types.

### OpenAI-compatible endpoints

The `openai` embedding provider supports `text-embedding-3-small` with 1536 float32
dimensions and the local `cl100k_base` tokenizer. Set `maxTokens` to 8192. The
gateway must support the model’s full input window because page indexing sizes
sections independently of this setting. It needs no `/tokenize` or readiness endpoint.

For the native OpenAI API, configure:

```sh
AI_EMBEDDING_MODELS='[{"model":"openai:text-embedding-3-small","url":"","maxTokens":8192}]'
```

Set `OPEN_AI_API_KEY` (the existing Parabol key), or `OPENAI_API_KEY` as a fallback.
An empty `url` uses `OPENAI_BASE_URL` if set, otherwise `https://api.openai.com/v1`.
An explicit `url` takes precedence. Include any API path prefix, such as `/v1`.
Use HTTPS for remote endpoints; HTTP is accepted for trusted local deployments.
URLs with credentials, a query or a fragment are rejected, and redirects are not
followed. Keys and provider error bodies are not logged by this adapter.

For LiteLLM or another compatible gateway, an optional `apiModel` sets the route
name sent to its API:

```sh
AI_EMBEDDING_MODELS='[{"model":"openai:text-embedding-3-small","apiModel":"openai/text-embedding-3-small","url":"http://localhost:4000/v1","maxTokens":8192}]'
```

The route must serve the same underlying `text-embedding-3-small` model at 1536
dimensions. `apiModel` does not change the canonical model id, vector tables or
queued jobs. It cannot select arbitrary weights or dimensions. Configure each
canonical model only once, including aliases of renamed models.

Requests make at most three attempts for connection failures, 408, 409, 429 and
5xx responses, within one 25-second deadline that also covers reading the response
body and waiting for `Retry-After`. Invalid inputs and vectors fail without retrying.

Harrier remains the default. The OpenAI profile and its retrieval thresholds are
experimental. In two synthetic boards, Similar Wording at 0.81 missed all seven
expected same-column links and grouped one pair with opposite meanings. Lowering
the threshold to 0.42 recovered the seven links but added six false links. These
boards do not establish a general default. Related Discussions has not been
validated on the current candidate-selection and ranking path.

Adding this provider does not restrict which content is embedded: the normal fill described
below still applies. Check which content may be sent to the configured provider
before enabling it, including when it is not the active model.

### Moving to a new model

The first time the embedder starts with a model listed, it creates that model's
tables and queues its fill: public templates and every card in a retro that hasn't
ended (only Similar Wording reads cards, and only while a retro is open), then team
templates, then a year of discussions and then pages, each newest first. The
whole fill sits behind every other kind of job. The tables and the jobs commit together,
so if the embedder dies while queueing, its next start tries again. Startup doesn't wait
for a model that isn't active.

The web server's `parabol_embedder_fill_jobs` metric counts the fill jobs of each model
in the queue, by workflow (`embed` for templates, reflections and discussions, `embedPage`
for pages) and state. A model drops out of it once it has no fill jobs left.
`parabol_embedder_jobs` leaves the fill out, so it only shows live work.

If a model's TEI is down, its fill jobs go back in the queue and their workers wait for
it. Everything else fails as it always has. With more than one worker, the first never
takes fill jobs, so a fill can't stall searches or new content. A job that's in flight
5 times when TEI goes down fails, in case it's what's taking TEI down.

1. Start the new model's TEI, using the pooling and model revision that its tuning used
   (Harrier's are on `tei-harrier` in `docker/stacks/development/docker-compose.yml`).
   List the model second, `[old, new]`, and note the time.
   People see no change while it fills. Keep one embedder replica, because an embedder
   fails any job whose model it doesn't list. Run two `AI_EMBEDDER_WORKERS` per TEI
   pod: more than that lengthens TEI's queue, and searches wait in it.
2. When the new model has vectors for its templates and recent discussions, swap to
   `[new, old]`. Searches and new content move to it. Pages without vectors yet still
   come up through keywords.
3. In `psql`, queue anything that failed along the way. New content was queued for
   both models, so this only matters for failures and for anything written while an
   older version, which queued new content for the active model alone, was running.
   Set the time from step 1. For another model, change its id and its table names.
   Like the fill, it takes every card in a retro that hasn't ended. Idle workers check
   the queue every minute, so the jobs start within one. Objects in a language Postgres
   has no text search for fail again each time, which is expected. Both statements are
   safe to repeat:

   ```sql
   \set modelId 'Parabol/harrier-oss-v1-270m-ONNX-INT8'
   \set step1At '2026-11-10 14:00:00+00'

   INSERT INTO "EmbeddingsJobQueueV2" ("jobType", "priority", "embeddingsMetadataId", "modelId", "jobData")
   SELECT
     'embed:start',
     CASE WHEN m."objectType" = 'retroReflection' THEN 400000000 ELSE 500000000 END,
     m."id",
     :'modelId',
     '{"forceBuildText": true}'::jsonb
   FROM "EmbeddingsMetadata" m
   WHERE m."language" IS NOT NULL
     AND (
       m."objectType" = 'meetingTemplate'
       OR (m."objectType" = 'retrospectiveDiscussionTopic' AND m."refUpdatedAt" > now() - interval '1 year')
       OR (
         m."objectType" = 'retroReflection'
         AND EXISTS (
           SELECT 1 FROM "RetroReflection" r
           JOIN "NewMeeting" nm ON nm."id" = r."meetingId"
           WHERE r."id" = m."refId" AND nm."endedAt" IS NULL
         )
       )
     )
     AND (
       m."refUpdatedAt" > :'step1At'
       OR NOT EXISTS (SELECT 1 FROM "Embeddings_harrier270m" e WHERE e."embeddingsMetadataId" = m."id")
     )
     AND NOT EXISTS (
       SELECT 1 FROM "EmbeddingsJobQueueV2" q
       WHERE q."embeddingsMetadataId" = m."id" AND q."modelId" = :'modelId'
     );

   INSERT INTO "EmbeddingsJobQueueV2" ("jobType", "priority", "pageId", "modelId")
   SELECT 'embedPage:start', 500000000, p."id", :'modelId'
   FROM "Page" p
   WHERE octet_length(p."plaintextContent") >= 200
     AND NOT EXISTS (
       SELECT 1 FROM "EmbeddingsPages_harrier270m" e
       WHERE e."pageId" = p."id" AND e."pageUpdatedAt" >= p."updatedAt" - interval '1 millisecond'
     )
   ON CONFLICT DO NOTHING;
   ```

4. When the fill is done, repeat step 3 with the current time, so it only picks up what
   failed, and check `EmbeddingsFailures`. Then remove the old model, `[new]`. After a
   soak, delete the old model's jobs and drop its tables.

Until the old tables are gone, going back is reordering the list: new content is queued
for both models, so the old one has kept up.

## Usage

The Embedder service is stateless and takes no arguments. Multiple instances
of the service may be started in order to match embedding load, or to
catch up on history more quickly, as long as they all list the same models.

## Resources

### PG as a Job Queue

- https://leontrolski.github.io/postgres-as-queue.html
- https://www.2ndquadrant.com/en/blog/what-is-select-skip-locked-for-in-postgresql-9-5/
