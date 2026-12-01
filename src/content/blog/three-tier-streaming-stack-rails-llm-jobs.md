# Building a three-tier streaming stack for long-running LLM jobs in Rails

> **Series:** Deep dive from [Week in review: 24 Nov–1 Dec 2026](/blog/week-in-review-2026-11-24) · source merge [Wedding-AI #33](https://github.com/SHoar/Wedding-AI/pull/33)

Long-running LLM work does not fit a single HTTP request. Multi-step Q&A—summarize wedding context, retrieve docs, generate an answer—can outlive reverse-proxy timeouts, lose WebSocket connections behind ingress, or fail when the primary model returns `429` before the user sees a single token.

On [Wedding-AI](https://github.com/SHoar/Wedding-AI), I shipped this as a **capability ladder**: persist a server-side run, stream progress over ActionCable, poll the job API as a shadow path, and only then fall back to SSE and synchronous `/ask`. The implementation landed in [PR #33](https://github.com/SHoar/Wedding-AI/pull/33) (Nov 2026). This post is how the pieces fit together and why the order matters.

## The problem with “just call OpenAI”

A naive flow—`POST /ask`, block until the model returns—is simple until it isn’t:

- **Timeouts** pile up at nginx, Puma, and the browser.
- **No partial progress** means users stare at a spinner through summarize + RAG + answer.
- **Retries** duplicate work if the client resubmits the same question.
- **Auth** for a long-lived stream is not the same as auth for a one-shot POST.

Agent-style Q&A needs a **run id**, durable status, and at least one streaming channel that can degrade without losing the answer.

## Layer 0: The job record (source of truth)

Everything hangs off `AiAskRun`. Creating a job is a normal JSON API call with JWT and wedding scope:

```ruby
# backend/app/controllers/api/ask_jobs_controller.rb (excerpt)
run = @wedding.ai_ask_runs.create!(
  user_id: current_auth[:user_id],
  question: question,
  status: "queued"
)
AiAskRunJob.perform_later(run.id)
render json: { run_id: run.id, status: run.status }, status: :accepted
```

`GET …/ask_jobs/:id` returns `{ run_id, status, answer, error, updated_at }`. If every transport fails, this endpoint is still the reconciliation point.

Sidekiq runs the work:

```ruby
# backend/app/jobs/ai_ask_run_job.rb (excerpt)
run.update!(status: "running", heartbeat_at: Time.current)
answer = client.start_run(run_id: run.id, wedding_id: run.wedding_id, ...)
run.update!(status: "completed", answer: answer, ...)
```

OpenAI quota errors and unexpected failures mark the run `failed` with a message instead of leaving clients guessing.

**Takeaway:** Never stream without a persisted run. The database row is the contract; Cable and SSE are optimizations on top.

## Layer 1: Progress events over Redis, then ActionCable

The AI service does not talk to the browser directly. It publishes JSON events to Redis:

```python
# ai_service/app/progress.py
CHANNEL_PREFIX = "ai_ask_run:"
r.publish(f"{CHANNEL_PREFIX}{run_id}", json.dumps(payload))
```

`execute_run` in `ai_service/app/services/runs.py` emits a small state machine: `run.started`, `step.started`, `run.completed` with the final answer, or `run.failed` with an error. That keeps the Python service stateless with respect to WebSockets—it only knows about Redis pub/sub.

A dedicated **backend-relay** process (see `deploy/k3d/base/backend-relay.yaml`) fans Redis messages into ActionCable streams named `ai_ask_run_<run_id>`, matching the naming documented in `docs/ai-qa.md`:

| Layer | Channel name |
|-------|----------------|
| Redis | `ai_ask_run:<run_id>` |
| ActionCable | `ai_ask_run_<run_id>` |

On the wire, JWT secures the WebSocket the same way it secures HTTP. `ApplicationCable::Connection` reads `?token=` on connect and rejects invalid tokens. `AiAskRunChannel` then checks wedding membership before subscribing:

```ruby
run = AiAskRun.find(params[:run_id])
unless current_auth[:wedding_ids].include?(run.wedding_id)
  reject
  return
end
stream_from "ai_ask_run_#{run.id}"
```

**Takeaway:** Push auth to connection time and scope channels to the resource (`run_id` + wedding), not to “logged in.”

## Layer 2: Client — Cable primary, poll in parallel

The React hook `useAskRunCable` implements the happy path and two safety nets at once:

1. Subscribe to `AiAskRunChannel` for `token.delta`, progress messages, and terminal `run.completed` / `run.failed`.
2. **Poll** `GET ask_jobs` every 2s while the run is active—so a missed Cable frame does not strand the UI.
3. **Timeout** the whole watch after 90s; after five consecutive poll failures, fail the run explicitly.

Relevant constants from `frontend/src/hooks/useAskRunCable.js`:

- `POLL_MS = 2000`
- `RUN_TIMEOUT_MS = 90_000`
- `MAX_CONSECUTIVE_POLL_FAILURES = 5`

Cable URL resolution prefers `VITE_ACTION_CABLE_URL` or derives `ws(s)://host/cable` with the JWT on the query string—important when ingress terminates TLS and you proxy `/cable` in nginx (`frontend/docker/default.conf.template`).

**Takeaway:** Treat WebSocket as fast path and **HTTP poll as backup**, not an either/or choice.

## Layer 3: UI degradation — SSE, then sync

`AIQnAPage.jsx` commits to the ladder in `handleSubmit`:

1. Try `createAskJob` → set `activeRun` → `useAskRunCable` drives the answer.
2. If job creation fails, call `runStreamThenSyncFallback`: `askWeddingAIStream` (SSE chunks), and on stream error, `askWeddingAI` (fully synchronous).

When Cable reports failure via `onFailed`, the same SSE → sync fallback runs with the stored question—so a dead WebSocket does not require the user to re-type.

That yields **three user-visible transports**:

| Tier | When | Mechanism |
|------|------|-----------|
| 1 | Default on k3d/prod path | ActionCable + poll |
| 2 | Cable/job path failed | SSE streaming `/ask` |
| 3 | Stream broken or simplest debug | Sync POST `/ask` |

`docs/ai-qa.md` documents the async path as primary and leaves sync/SSE as explicit fallbacks—useful for operators, not only frontend devs.

**Takeaway:** Name fallbacks in product docs and wire them in the UI; “we have SSE somewhere” is not a degradation strategy.

## End-to-end flow

```text
Browser                Rails API              Sidekiq           AI service
   | POST ask_jobs          |                     |                  |
   |---------------------->| enqueue job         |                  |
   |<------ 202 run_id -----|                     |                  |
   |                       | perform             |                  |
   |                       |-------------------->| POST /runs       |
   |                       |                     |----------------->|
   |                       |                     |                  | Redis publish
   | WS /cable             |                     |                  |
   |<----- token deltas ---| (relay fan-out)     |                  |
   | GET ask_jobs (poll)   |                     |                  |
   |<----- snapshot -------|                     |                  |
```

On failure at any streaming tier, the page collapses to SSE, then sync, while the run row (if created) still reflects `failed` or `completed` for debugging.

## What we did not do (on purpose)

- **No LLM with shell access** — workers call a bounded HTTP API (`/runs`), not arbitrary tools.
- **No single-protocol assumption** — ingress and mobile networks break WebSockets often enough that poll + SSE earn their keep.
- **No anonymous Cable** — missing JWT rejects at connection time.

Ollama failover on `402`/`429` lives in `ai_service/app/llm_provider.py` (`run_with_chat_failover`); it protects the worker from quota death but is a separate concern from transport choice.

## Checklist for your next async AI feature

1. **Create a run model** with `queued | running | completed | failed` before choosing Cable vs SSE.
2. **Publish progress** from the worker tier via a bus (Redis is enough) and keep the browser-facing stream dumb.
3. **Authenticate WebSockets** with the same claims you use for HTTP, scoped to the resource id.
4. **Poll the run API** while subscribed—cheap insurance against dropped frames.
5. **Document and implement** at least one fallback path that does not require the user to resubmit.
6. **Test behind your real ingress** (`/cable` proxy, timeouts)—k3d with `*.nip.io` caught issues we would not see on localhost-only dev.

## Further reading in the repo

- [docs/ai-qa.md](https://github.com/SHoar/Wedding-AI/blob/main/docs/ai-qa.md) — API flow and provider failover
- [PR #33 diff](https://github.com/SHoar/Wedding-AI/pull/33) — full vertical slice
- Plan doc for phases 0–2: `docs/superpowers/plans/2026-11-29-k3d-async-agentic-phase-0-2.md`

---

*Sean Hoar builds platform and agent-safe systems—LLMs as bounded tools, not autonomous operators. Roanoke, VA.*