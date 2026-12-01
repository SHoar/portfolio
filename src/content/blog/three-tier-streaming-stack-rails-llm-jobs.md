# Why my wedding app has three ways to deliver one answer

> **Series:** a deep dive from [Week in review](/blog/week-in-review-2026-11-24) · source merge [Wedding-AI #33](https://github.com/SHoar/Wedding-AI/pull/33)

I didn't set out to build three ways to deliver one answer. I set out to stop staring at a spinner. This started as a software-factory experiment: a local k3d agentic RAG system built on a failed one-shot clone of Zola. I'm six months into marriage, so yes, I'm building wedding software after the wedding.

Then my OpenAI account ran out of credits, and half of this design suddenly made sense. Here's how the pieces fit, and the order I'd build them in again.

## Why not "just call OpenAI"?

I started there, and it's fine until it isn't. Multi-step answers (summarize context, retrieve docs, generate) outlast most reverse-proxy timeouts. WebSockets drop behind ingress. And as I learned, the model can fail before anyone sees a token. A single request/response can't handle all of that, so I needed a run id and a durable status.

## Step 1: The job record is the source of truth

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

`GET …/ask_jobs/:id` returns `{ run_id, status, answer, error, updated_at }`. If every transport fails, this endpoint still has the answer.

Sidekiq runs the work:

```ruby
# backend/app/jobs/ai_ask_run_job.rb (excerpt)
run.update!(status: "running", heartbeat_at: Time.current)
answer = client.start_run(run_id: run.id, wedding_id: run.wedding_id, ...)
run.update!(status: "completed", answer: answer, ...)
```

Quota errors and surprise exceptions mark the run `failed` with a message, so the client never has to guess. My rule: never stream without a saved run.

## Step 2: Keep the stream dumb

The Python service publishes events to Redis, and a small relay process fans them into ActionCable. That way the AI service never has to know what a WebSocket is.

```python
# ai_service/app/progress.py
CHANNEL_PREFIX = "ai_ask_run:"
r.publish(f"{CHANNEL_PREFIX}{run_id}", json.dumps(payload))
```

`execute_run` emits a small state machine: `run.started`, `step.started`, `run.completed` with the final answer, or `run.failed` with an error. The relay (`deploy/k3d/base/backend-relay.yaml`) maps the Redis channel to an ActionCable stream:

| Layer | Channel name |
|-------|----------------|
| Redis | `ai_ask_run:<run_id>` |
| ActionCable | `ai_ask_run_<run_id>` |

Auth happens at connection time with the same JWT as HTTP, and each channel is scoped to the wedding that owns the run:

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

The React hook `useAskRunCable` listens on Cable and polls every 2 seconds anyway. It times out after 90 seconds, and it gives up after five failed polls:

- `POLL_MS = 2000`
- `RUN_TIMEOUT_MS = 90_000`
- `MAX_CONSECUTIVE_POLL_FAILURES = 5`

I treat the WebSocket as the fast path and the poll as the safety net. If a Cable frame goes missing, the UI doesn't get stuck.

## Step 4: Name your fallbacks

If job creation fails, the page tries SSE and then a plain synchronous call. If Cable reports a failure, the same fallback runs with the stored question, so nobody has to retype.

| Tier | When | Mechanism |
|------|------|-----------|
| 1 | Default on k3d/prod path | ActionCable + poll |
| 2 | Cable/job path failed | SSE streaming `/ask` |
| 3 | Stream broken or simplest debug | Sync POST `/ask` |

I wrote these into [`docs/ai-qa.md`](https://github.com/SHoar/Wedding-AI/blob/main/docs/ai-qa.md) too. "We have SSE somewhere" isn't a degradation strategy. A named, documented fallback is.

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

## What I left out on purpose

- **No LLM with shell access.** The worker calls a bounded `/runs` API, nothing more.
- **No single-protocol assumption.** Ingress and mobile networks break WebSockets more often than you'd think.
- **No anonymous Cable.** No JWT means rejection at connection time.

## The fallback I didn't plan to need

I hadn't touched this project in six months. When I fired it up, `gpt-5-nano` told me I was out of credits. I'd assumed I was on a $30 refresh schedule, and I still don't know what changed in my OpenAI platform account. That's on my to-do list.

So I added a fourth layer: when OpenAI returns a `402` or `429`, the AI service fails over to a local Ollama model (`run_with_chat_failover` in `llm_provider.py`). It's separate from the transport ladder, but it came from the same idea. Build the path you hope never to use, because your own account will eventually test it.

About 35 minutes of this was me and Cursor trading commits on a Sunday afternoon. Testing behind k3d with `*.nip.io` caught problems that localhost never would have shown me.

## Checklist for your next async AI feature

1. **Create a run model** with `queued | running | completed | failed` before choosing Cable vs SSE.
2. **Publish progress** from the worker tier through a bus (Redis is enough) and keep the browser-facing stream dumb.
3. **Authenticate WebSockets** with the same claims you use for HTTP, scoped to the resource id.
4. **Poll the run API** while subscribed. It's cheap insurance against dropped frames.
5. **Document and implement** at least one fallback that doesn't make the user resubmit.
6. **Test behind your real ingress** (`/cable` proxy, timeouts).

And a bonus: check your token balance before you build the system that depends on it.

*— Sean, Roanoke VA*
