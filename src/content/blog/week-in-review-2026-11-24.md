# Week in review: a wedding app, an empty OpenAI balance and a physical flyer generator

*This week: a 4,267-line PR for a wedding app, an OpenAI balance that ran dry, and a physical flyer generator that so far has produced only a PNG.*

Quick backstory. I've been hearing a lot about "software factories" and "agentic factories," so I wanted to build one myself. I picked a local Kubernetes (k3d, which runs a small cluster inside Docker) agentic RAG system (an AI that looks things up in your documents before it answers, and works through several steps) as the project. For the idea, I took a one-shot clone of Zola, the wedding-planning site, that didn't work out, and I turned that into a wedding planner. I've now been married six months, so the timing is perfect.

That project is [Wedding-AI](https://github.com/SHoar/Wedding-AI). Last Sunday I merged a 4,267-line PR into it: 88 files, 17 commits. About 35 minutes of that was me and Cursor trading commits. The rest of the week was quieter, but I'm just as proud of it.

---

## The big one: Wedding-AI #33

**Merged:** Sunday night, 29 Nov 2026 · **17 commits** · [SHoar/Wedding-AI#33](https://github.com/SHoar/Wedding-AI/pull/33)

The goal was to answer wedding questions asynchronously instead of making the user wait on a spinner. What landed:

- **A k3d stack** at `wedding.127.0.0.1.nip.io` (nip.io is a wildcard DNS service that points names like that at localhost). `k3d-up.sh` exits non-zero if a rollout stalls instead of reporting success.
- **Async Q&A jobs.** Rails saves a run (`AiAskRun`), Sidekiq (a background job runner) picks it up, and the Python AI service does the thinking.
- **Live progress** through Redis (a fast in-memory store that can broadcast messages) and ActionCable (Rails' WebSocket layer, which pushes live updates to the browser), with JWT auth (signed login tokens) scoped per wedding.
- **A fallback ladder in the UI:** ActionCable plus polling (asking the server for status every couple of seconds), then SSE (server-sent events, a simple one-way stream from server to browser), then a plain synchronous call.
- **Ollama as a backup LLM** (Ollama runs open models on your own machine) when OpenAI returns a `402` or `429`.

That last one was a surprise. I started the app two weeks before the wedding and didn't touch it afterward. When I came back, the OpenAI balance was empty and every call failed. The app now falls back to a local model on its own. `gemma4:26B` was too heavy for my MacBook Air M3, so it runs `gemma3:4b`, and I still need to tune chunk size (how big a slice of each document the model reads at once) for it.

The design rule: the model sits behind an HTTP boundary, every run is saved, and every fallback is named. The full tour is in [the streaming post](/blog/three-ways-to-deliver-one-ai-answer).

---

## RVNUG: nearly autonomous, and I'm proud of it

This is the work I'm happiest about. I'm running [RVNUG.org](https://rvnug.org) in a state that's close to autonomous. Meetup data refreshes land on their own (#600–#604), Dependabot (GitHub's bot for dependency updates) opens its PRs, and I mostly review and merge. The backlog has expansion features aimed at bringing member attraction back toward pre-COVID levels. Fingers crossed.

This week's changes on [project-oolong](https://github.com/RVNUG/project-oolong):

- **Dependabot goes daily ([#598](https://github.com/RVNUG/project-oolong/pull/598)).** On Tuesday I switched it from weekly to daily at 01:00 UTC. Monday batches were turning into "merge twenty PRs or drown." Seven small merges followed ([#605](https://github.com/RVNUG/project-oolong/pull/605)–[#611](https://github.com/RVNUG/project-oolong/pull/611)): `vite` 8.4.0, `vitest` 5.1.2, `react-router` 8.5.3, and a few more.
- **Docs for the midnight question ([#599](https://github.com/RVNUG/project-oolong/pull/599)).** `FEATURE_COMMUNITY_SHOWCASE` is a workflow variable, and `GITHUB_TOKEN` comes from Actions, so neither is a secret you create. Three lines of docs now save a future contributor a lot of confusion. See [`docs/deployment/GITHUB_ACTIONS.md`](https://github.com/RVNUG/project-oolong/blob/master/docs/deployment/GITHUB_ACTIONS.md).

### Next up: a physical flyer generator

The next RVNUG feature is a **physical flyer generator**: a small local page builder in `project-oolong/flyer`, run with Vite (a fast front-end build tool). It pulls from the repo and our Meetup events, so a new flyer is a refresh and not a trip to a design app. So far it has produced one PNG, which went into our internal Discord. Nothing has been printed yet, and the blocker is boring: I was traveling last weekend, I'm traveling this one, and the weekend after that is my first realistic shot at taping a few flyers up around Roanoke.

There's one more reason I'm not rushing. The new year may bring some changes to the RVNUG site that I can't talk about yet. I'd rather print flyers once than reprint them. More on that soon.

---

## One CVE, four lines

On my [vite-plugin-pwa fork](https://github.com/SHoar/vite-plugin-pwa) ([#3](https://github.com/SHoar/vite-plugin-pwa/pull/3)) I set a minimum version for `serialize-javascript` (7.1.3+, for CVE-2026-115897, a publicly tracked security flaw). A workspace override only protects me, but a floor in `package.json` protects anyone who uses the fork. Copilot's agent wrote the declaration, and I merged it after checking the lockfile. Caveat: the complete fix is waiting on more detail than a version bump, so for now this is a pin and my own repo carries a workaround.

---

## What I'd do differently

A billing alert would have caught that empty balance, and it's set up now. The bigger lesson from building a small "factory" at home is that agentic systems need the boring parts first: saved runs, scoped auth, a written dependency policy.

Next up might be k3d from laptop to `*.nip.io`, tuning chunk size for the small local model, or a Dependabot triage guide. And, once the new year's changes are public, the flyer generator. I'll see which one itches first.

*— Sean, Roanoke VA*
