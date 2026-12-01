# Why my wedding app has three ways to deliver one answer

> **Series:** a deep dive from [Week in review](/blog/week-in-review-2026-11-24) · source merge [Wedding-AI #33](https://github.com/SHoar/Wedding-AI/pull/33)

*Short version: how to deliver LLM answers in Rails when requests time out, WebSockets drop and the provider says no.*

I wanted to stop staring at a spinner. The backstory (a local k3d agentic RAG experiment: k3d runs a small Kubernetes cluster inside Docker, and RAG means the AI looks things up in your documents before answering) is in the week-in-review post, so here is just the design and the one failure that shaped it.

The failure: I started this two weeks before my wedding and didn't touch it for six months. When I came back, the OpenAI balance had run dry and every request returned a `402`. A single request/response had nowhere to put that error, which is why the design below has a saved run, a stream, a poll and a fallback.

## Why not "just call OpenAI"?

I started there, and it's fine until it isn't. Multi-step answers (summarize context, retrieve docs, generate) outlast most reverse-proxy timeouts (a reverse proxy is the server, like nginx, that sits in front of your app). WebSockets (long-lived two-way browser connections) drop behind ingress (Kubernetes' front door for outside traffic). And the model itself can say no, with a `429` or `402`, before anyone sees a token. A single request/response can't handle all of that, so I needed a run id and a durable status.

- **Timeouts** pile up at nginx, Puma (the Rails web server), and the browser.
- **No partial progress** means users stare at a spinner through summarize + RAG + answer.
- **Retries** duplicate work if the client resubmits the same question.
- **Auth** for a long-lived stream is not the same as auth for a one-shot POST.

## Step 1: The job record is the source of truth

Everything hangs off `AiAskRun`. Creating a job is a normal JSON API call with JWT (a signed login token) and wedding scope:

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

Sidekiq (Rails' background job runner) runs the work:

```ruby
# backend/app/jobs/ai_ask_run_job.rb (excerpt)
run.update!(status: "running", heartbeat_at: Time.current)
answer = client.start_run(run_id: run.id, wedding_id: run.wedding_id, ...)
run.update!(status: "completed", answer: answer, ...)
```

Quota errors and surprise exceptions mark the run `failed` with a message, so the client never has to guess. My rule: never stream without a saved run.

## Step 2: Keep the stream dumb

The Python service publishes events to Redis (a fast in-memory store that can broadcast messages), and a small relay process fans them into ActionCable (Rails' built-in WebSocket layer). That way the AI service never has to know what a WebSocket is.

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

Being logged in isn't enough. You have to belong to that wedding.

## Step 3: Trust the WebSocket, but verify

The React hook `useAskRunCable` listens on Cable and polls (asks the server for status) every 2 seconds anyway. It times out after 90 seconds, and it gives up after five failed polls:

- `POLL_MS = 2000`
- `RUN_TIMEOUT_MS = 90_000`
- `MAX_CONSECUTIVE_POLL_FAILURES = 5`

The WebSocket is the fast path and the poll is the safety net. If a Cable frame goes missing, the UI doesn't get stuck. The Cable URL comes from `VITE_ACTION_CABLE_URL` or is derived as `ws(s)://host/cable` with the JWT on the query string, which matters when ingress terminates TLS and nginx proxies `/cable` (`frontend/docker/default.conf.template`).

## Step 4: Name your fallbacks

If job creation fails, `AIQnAPage.jsx` tries SSE (server-sent events, a one-way HTTP stream) and then a plain synchronous call. If Cable reports a failure, the same fallback runs with the stored question, so nobody has to retype.

| Tier | When | Mechanism |
|------|------|-----------|
| 1 | Default on k3d/prod path | ActionCable + poll |
| 2 | Cable/job path failed | SSE streaming `/ask` |
| 3 | Stream broken or simplest debug | Sync POST `/ask` |

The fallbacks are also documented in [`docs/ai-qa.md`](https://github.com/SHoar/Wedding-AI/blob/main/docs/ai-qa.md), so they are deliberate rather than leftover code.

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
   |<-- run/step events ---| (relay fan-out)     |                  |
   | GET ask_jobs (poll)   |                     |                  |
   |<----- snapshot -------|                     |                  |
```

## Ollama failover and what it cost

`run_with_chat_failover` in `ai_service/app/llm_provider.py` switches to a local Ollama model (Ollama runs open models on your own machine) when OpenAI returns a `402` or `429`. On a MacBook Air M3, `gemma4:26B` was too memory-hungry to be usable, so I dropped to `gemma3:4b`. It works, but answers are weaker, and I still need to control retrieval chunk size (how much of each document the model reads at once) more tightly because the small model chokes on large contexts.

Two constraints I kept on purpose: the worker only calls a bounded `/runs` API (no shell access for the model), and Cable rejects connections without a JWT.

## Checklist for your next async AI feature

1. **Create a run model** with `queued | running | completed | failed` before choosing Cable vs SSE.
2. **Publish progress** from the worker tier via a bus (Redis is enough) and keep the browser-facing stream dumb.
3. **Authenticate WebSockets** with the same claims you use for HTTP, scoped to the resource id.
4. **Poll the run API** while subscribed. It's cheap insurance against dropped frames.
5. **Document and implement** at least one fallback path that does not require the user to resubmit.
6. **Test behind your real ingress** (`/cable` proxy, timeouts).

Bonus: put a balance alert on the provider account. Mine sat empty for six months.

## Further reading

- [docs/ai-qa.md](https://github.com/SHoar/Wedding-AI/blob/main/docs/ai-qa.md): API flow and provider failover
- [PR #33 diff](https://github.com/SHoar/Wedding-AI/pull/33): the full vertical slice

*More from this week, including a physical flyer generator for RVNUG: [Week in review](/blog/week-in-review-2026-11-24).*

*— Sean, Roanoke VA*
