# Week in review: I built a wedding app six months after my wedding

Quick backstory. I've been hearing a lot about "software factories" and "agentic factories," so I wanted to build one myself. I picked a local Kubernetes (k3d) agentic RAG system as the project. For the idea, I took a one-shot clone of Zola that didn't work out, and I turned that into a wedding planner. I've now been married six months, so the timing is perfect.

That project is [Wedding-AI](https://github.com/SHoar/Wedding-AI). Last Sunday I merged a 4,267-line PR into it: 88 files, 17 commits. About 35 minutes of that was me and Cursor trading commits. The rest of the week was quieter, but I'm just as proud of it.

---

## The big one: Wedding-AI #33

**Merged:** Sunday night, 29 Nov 2026 · **17 commits** · [SHoar/Wedding-AI#33](https://github.com/SHoar/Wedding-AI/pull/33)

The goal was to answer wedding questions asynchronously instead of making the user wait on a spinner. What landed:

- **A k3d stack** at `wedding.127.0.0.1.nip.io`. `k3d-up.sh` fails loudly if a rollout stalls, because silent success is worse than an error.
- **Async Q&A jobs.** Rails saves a run (`AiAskRun`), Sidekiq picks it up, and the Python AI service does the thinking.
- **Live progress** through Redis and ActionCable, with JWT auth scoped per wedding.
- **A fallback ladder in the UI:** ActionCable plus polling, then SSE, then a plain synchronous call.
- **Ollama as a backup LLM** when OpenAI returns a `402` or `429`.

That last one was a surprise. I added it after my OpenAI account ran dry. I'd assumed I was on a $30 token reset schedule, and it turns out I wasn't. Nothing teaches resilience like your own wallet and a failing request. Now the app switches to a local Gemma model on its own, and I'm sleeping better.

The pattern is what I call agent-safe. The model sits behind an HTTP boundary, every run is saved, and every fallback is deliberate. The full tour is in [the streaming post](/blog/three-tier-streaming-stack-rails-llm-jobs).

---

## RVNUG: nearly autonomous, and I'm proud of it

This is the work I'm happiest about. I'm running [RVNUG.org](https://rvnug.org) in a state that's close to autonomous. Meetup data refreshes land on their own (#600–#604), Dependabot opens its PRs, and I mostly review and merge. The backlog has expansion features aimed at bringing member attraction back toward pre-COVID levels. Fingers crossed.

This week's changes on [project-oolong](https://github.com/RVNUG/project-oolong):

- **Dependabot goes daily ([#598](https://github.com/RVNUG/project-oolong/pull/598)).** On Tuesday I switched it from weekly to daily at 01:00 UTC. Monday batches were turning into "merge twenty PRs or drown." Seven small merges followed ([#605](https://github.com/RVNUG/project-oolong/pull/605)–[#611](https://github.com/RVNUG/project-oolong/pull/611)): `vite` 8.4.0, `vitest` 5.1.2, `react-router` 8.5.3, and a few more. Small and frequent beats big and scary.
- **Docs for the midnight question ([#599](https://github.com/RVNUG/project-oolong/pull/599)).** `FEATURE_COMMUNITY_SHOWCASE` is a workflow variable, and `GITHUB_TOKEN` comes from Actions, so neither is a secret you create. Three lines of docs now save a future contributor a lot of confusion. See [`docs/deployment/GITHUB_ACTIONS.md`](https://github.com/RVNUG/project-oolong/blob/master/docs/deployment/GITHUB_ACTIONS.md).

---

## One CVE, four lines

On my [vite-plugin-pwa fork](https://github.com/SHoar/vite-plugin-pwa) ([#3](https://github.com/SHoar/vite-plugin-pwa/pull/3)) I set a minimum version for `serialize-javascript` (7.1.3+, for CVE-2026-115897). A workspace override only protects me, but a floor in `package.json` protects anyone who uses the fork. Copilot's agent wrote the declaration, and I merged it after checking the lockfile.

---

## Takeaways

None of this was on a timesheet, and all of it will show up in my paid work: run records before streams, auth scoped to the resource, dependency policy written down, and CVE fixes at the package boundary. I'm also leaving this week convinced that building a small "factory" at home is the best way to learn what agentic systems need.

Next up might be k3d from laptop to `*.nip.io`, Ollama-only-on-quota-errors, or a Dependabot triage guide that doesn't burn out the maintainer. I'll see which one itches first.

*— Sean, Roanoke VA*
