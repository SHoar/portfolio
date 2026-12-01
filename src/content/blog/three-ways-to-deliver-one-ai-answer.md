# Why my wedding app has three ways to deliver one answer

> **Series:** a deep dive from [Week in review](/blog/week-in-review-2026-11-24) · source merge [Wedding-AI #33](https://github.com/SHoar/Wedding-AI/pull/33)

*Short version: how to deliver LLM answers in Rails when requests time out, WebSockets drop and the provider says no.*

I wanted to stop staring at a spinner. The backstory is in the week-in-review post, so here is the design and the one failure that shaped it.

The failure: I started this two weeks before my wedding and didn't touch it for six months. When I came back, every request returned a `402`. I opened the OpenAI dashboard, checked API key usage, and saw I was out of credits. I didn't want to pour money back into OpenAI without trying my local Ollama model first, so (huge sigh) I pointed it at Ollama. A single request/response had nowhere useful to put that error. That is why this design has a saved run, a stream you can listen to, a poll if the stream lies, and a fallback when the whole job path is dead.

Here is the system that came out of that: a saved run on Rails, work on Sidekiq, thinking in the AI service, live progress over Redis → relay → ActionCable, a poll for when Cable lies, and OpenAI with Ollama as backup.

```mermaid
flowchart LR
  Browser[Browser]
  RailsAPI["Rails API"]
  Sidekiq[Sidekiq]
  AiService["AI service"]
  Redis[Redis]
  Relay[Relay]
  ActionCable[ActionCable]
  OpenAI[OpenAI]
  Ollama[Ollama]
  Browser -->|"POST ask_jobs"| RailsAPI
  RailsAPI --> Sidekiq
  Sidekiq --> AiService
  AiService --> Redis
  Redis --> Relay
  Relay --> ActionCable
  ActionCable -->|"run / step events"| Browser
  Browser -->|poll| RailsAPI
  AiService --> OpenAI
  AiService --> Ollama
```

## Why not "just call OpenAI"?

I started there, and it's fine until it isn't. Multi-step answers (summarize context, retrieve docs, generate) outlast most reverse-proxy timeouts. WebSockets (long-lived two-way browser connections) drop behind ingress. And the model itself can say no, with a `429` or `402`, before anyone sees a token. A single request/response can't handle all of that, so I needed a run id and a durable status.

- **Timeouts** pile up at nginx, Puma, and the browser.
- **No partial progress** means users stare at a spinner through summarize + RAG + answer.
- **Retries** duplicate work if the client resubmits the same question.
- **Auth** for a long-lived stream is not the same as auth for a one-shot POST.

## Step 1: The job record is the source of truth

Everything hangs off `AiAskRun`. Creating a job is a normal JSON API call with a JWT and wedding scope:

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

`GET …/ask_jobs/:id` returns `{ run_id, status, answer, error, updated_at }`. If every transport fails, this endpoint still has the answer.

Sidekiq runs the work:

```ruby
# backend/app/jobs/ai_ask_run_job.rb (excerpt)
run.update!(status: "running", heartbeat_at: Time.current)
answer = client.start_run(run_id: run.id, wedding_id: run.wedding_id, ...)
run.update!(status: "completed", answer: answer, ...)
```

Quota errors and surprise exceptions mark the run `failed` with a message, so the client never has to guess. I don't stream without a saved run anymore.

## Step 2: Progress over Redis, Cable at the edge

The Python service publishes events to Redis, and a small relay process fans them into ActionCable (Rails' built-in WebSocket layer). That way the AI service never has to know what a WebSocket is.

```python
# ai_service/app/progress.py
CHANNEL_PREFIX = "ai_ask_run:"
r.publish(f"{CHANNEL_PREFIX}{run_id}", json.dumps(payload))
```

`execute_run` in `ai_service/app/services/runs.py` emits a small state machine: `run.started`, `step.started`, `run.completed` with the final answer, or `run.failed` with an error. There is no token streaming; the UI sees step progress and then the whole answer. The relay (`deploy/k3d/base/backend-relay.yaml`) maps the Redis channel to an ActionCable stream, matching `docs/ai-qa.md`:

| Layer | Channel name |
|-------|----------------|
| Redis | `ai_ask_run:<run_id>` |
| ActionCable | `ai_ask_run_<run_id>` |

Auth happens at connection time with the same JWT as HTTP (`ApplicationCable::Connection` reads `?token=`), and each channel is scoped to the wedding that owns the run:

```ruby
run = AiAskRun.find(params[:run_id])
unless current_auth[:wedding_ids].include?(run.wedding_id)
  reject
  return
end
stream_from "ai_ask_run_#{run.id}"
```

A valid login is not enough on its own. The JWT has to include that wedding, or Cable rejects the subscription.

## Step 3: Subscribe, and poll anyway

The React hook `useAskRunCable` listens on Cable and polls every 2 seconds anyway. It times out after 90 seconds, and it gives up after five failed polls:

- `POLL_MS = 2000`
- `RUN_TIMEOUT_MS = 90_000`
- `MAX_CONSECUTIVE_POLL_FAILURES = 5`

Cable is the fast path. The poll is there because frames go missing, especially behind real ingress. If a Cable frame disappears, the UI should not sit there forever. The Cable URL comes from `VITE_ACTION_CABLE_URL` or is derived as `ws(s)://host/cable` with the JWT on the query string, which matters when ingress terminates TLS and nginx proxies `/cable` (`frontend/docker/default.conf.template`).

## Step 4: Name the fallbacks

If job creation fails, `AIQnAPage.jsx` tries SSE (server-sent events, a one-way HTTP stream) and then a plain synchronous call. If Cable reports a failure, the same fallback runs with the stored question, so nobody has to retype.

| Tier | When | Mechanism |
|------|------|-----------|
| 1 | Default on k3d/prod path | ActionCable + poll |
| 2 | Cable/job path failed | SSE streaming `/ask` |
| 3 | Stream broken or simplest debug | Sync POST `/ask` |

I wrote the ladder down in [`docs/ai-qa.md`](https://github.com/SHoar/Wedding-AI/blob/main/docs/ai-qa.md) so the fallbacks stay deliberate instead of leftover code.

The happy path looks like this: create the run, do the work, push progress over Cable (relayed from Redis), and keep polling the snapshot:

```mermaid
sequenceDiagram
  participant Browser
  participant RailsAPI as Rails API
  participant Sidekiq
  participant AiService as AI service

  Browser->>RailsAPI: POST ask_jobs
  Note over RailsAPI: enqueue job
  RailsAPI-->>Browser: 202 run_id
  RailsAPI->>Sidekiq: perform
  Sidekiq->>AiService: POST /runs
  Note over AiService: Redis publish
  AiService-->>Browser: run/step events via Cable relay
  Browser->>RailsAPI: GET ask_jobs poll
  RailsAPI-->>Browser: snapshot
```

## Ollama failover and what it cost

`run_with_chat_failover` in `ai_service/app/llm_provider.py` switches to a local Ollama model when OpenAI returns a `402` or `429`. On the MacBook Air M3, `gemma4:26B` froze the machine while the k3d stack was up. I force-quit Docker, Cursor, and anything using more than about 500MB of RAM, then dropped to `gemma3:4b`. It works, but answers are weaker, and I still need to control retrieval chunk size more tightly because the small model chokes on large contexts.

Two constraints I kept on purpose: the worker only calls a bounded `/runs` API (no shell access for the model), and Cable rejects connections without a JWT.

## Checklist for the next async AI feature

1. Create a run model with `queued | running | completed | failed` before choosing Cable vs SSE.
2. Publish progress from the worker via a bus (Redis is enough) and keep the browser-facing stream thin.
3. Authenticate WebSockets with the same claims you use for HTTP, scoped to the resource id.
4. Poll the run API while subscribed. Cheap insurance against dropped frames.
5. Document and implement at least one fallback that does not make the user resubmit.
6. Test behind your real ingress (`/cable` proxy, timeouts).
7. Put a balance alert on the provider account. Mine sat empty for six months.

## Terms, in plain English

- **k3d** — a small Kubernetes cluster that runs inside Docker.
- **RAG** — the model looks things up in your documents before it answers.
- **Redis** — a fast in-memory store; here it broadcasts progress messages.
- **Sidekiq** — Rails background jobs.
- **JWT** — a signed login token.
- **Ollama** — runs open models on your own machine.
- **nip.io** — wildcard DNS that points names like `wedding.127.0.0.1.nip.io` at localhost.
- **Reverse proxy** — the server in front of the app (nginx here) that terminates TLS and enforces timeouts.
- **Ingress** — Kubernetes' front door for outside traffic.
- **Puma** — the Rails web server.
- **WebSocket** — a long-lived two-way browser connection.
- **ActionCable** — Rails' WebSocket layer.
- **SSE** — server-sent events; a one-way HTTP stream from server to browser.

## Further reading

- [docs/ai-qa.md](https://github.com/SHoar/Wedding-AI/blob/main/docs/ai-qa.md): API flow and provider failover
- [PR #33 diff](https://github.com/SHoar/Wedding-AI/pull/33): the full vertical slice

*More from this week, including a physical flyer generator for RVNUG: [Week in review](/blog/week-in-review-2026-11-24).*

*— Sean, Roanoke VA*
