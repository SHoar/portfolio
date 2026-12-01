# Week in review: a wedding app, an empty OpenAI balance and a physical flyer generator

*This week: a 4,267-line PR for a wedding app, an OpenAI balance that ran dry, and a physical flyer generator that so far has produced only a PNG.*

I've been hearing a lot about "software factories" and "agentic factories," so I decided to build a small "agent factory" at home: a local k3d cluster (Kubernetes in Docker) running an AI that can look things up in your documents. My idea for it came from a one-shot Zola clone that didn't work out, so it turned into a wedding planner. I've been married six months, so, perfect timing.

That project is [Wedding-AI](https://github.com/SHoar/Wedding-AI). Last Sunday I merged a 4,267-line PR into it: 88 files, 17 commits. About 35 minutes of that was me and Cursor trading commits. The rest of the week was quieter, but I'm just as proud of it.

---

## The big one: Wedding-AI #33

**Merged:** Sunday night, 29 Nov 2026 · **17 commits** · [SHoar/Wedding-AI#33](https://github.com/SHoar/Wedding-AI/pull/33)

The goal was to answer wedding questions asynchronously instead of making the user wait on a spinner. What landed:

- **A k3d stack** at `wedding.127.0.0.1.nip.io`. `k3d-up.sh` exits non-zero if a rollout stalls instead of reporting success.
- **Async Q&A jobs.** Rails saves a run (`AiAskRun`), Sidekiq picks it up, and the Python AI service does the thinking.
- **Live progress** through Redis and ActionCable, with JWT auth scoped per wedding.
- **A fallback ladder in the UI:** ActionCable plus polling, then SSE, then a plain synchronous call.
- **Ollama as a backup** when OpenAI returns a `402` or `429`.

Here is the shape of that update in one picture: the browser creates a saved run on Rails, Sidekiq hands it to the AI service, progress comes back over Redis → relay → ActionCable, and the UI still polls so a dropped WebSocket does not strand anyone. If OpenAI says no, the same worker can fall over to Ollama. The walkthrough lives in [the streaming post](/blog/three-ways-to-deliver-one-ai-answer).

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

The short version of why that ladder exists: I started the app two weeks before the wedding and left it alone for six months. When I came back, every request failed with a `402`. I opened the OpenAI dashboard, checked API key usage, and saw I was out of credits. I didn't want to pour money back in without trying a local model first — huge sigh — so I pointed it at Ollama. `gemma4:26B` froze the MacBook Air under the k3d stack; I had to force-quit Docker, Cursor, and anything using more than about 500MB of RAM. It runs `gemma3:4b` now. Answers are weaker, and I still need to tune chunk size for the small model.

---

## RVNUG: nearly autonomous, and I'm proud of it

This is the work I'm happiest about. Meetup data refreshes on [RVNUG.org](https://rvnug.org) land on their own (#600–#604) while I mostly review and merge. Dependabot opens its PRs; I don't babysit the pipeline. The backlog still has expansion features aimed at bringing member attraction back toward pre-COVID levels. Fingers crossed.

This week's changes on [project-oolong](https://github.com/RVNUG/project-oolong):

- **Dependabot goes daily ([#598](https://github.com/RVNUG/project-oolong/pull/598)).** On Tuesday I switched it from weekly to daily at 01:00 UTC. Monday batches had grown to twenty or so PRs at a time, so I moved it to daily. Seven small merges came through this week ([#605](https://github.com/RVNUG/project-oolong/pull/605)–[#611](https://github.com/RVNUG/project-oolong/pull/611)), with no drama: `vite` 8.4.0, `vitest` 5.1.2, `react-router` 8.5.3, and a few more.
- **Actions docs ([#599](https://github.com/RVNUG/project-oolong/pull/599)).** `FEATURE_COMMUNITY_SHOWCASE` is a workflow variable, not a secret, and `GITHUB_TOKEN` comes from Actions for free. I wrote that down in [`docs/deployment/GITHUB_ACTIONS.md`](https://github.com/RVNUG/project-oolong/blob/master/docs/deployment/GITHUB_ACTIONS.md) so the next person (probably midnight-me) doesn't have to rediscover it.

### Next up: a physical flyer generator

I built about 90% of a **physical flyer generator** at our last Code & Coffee — a small local page builder in `project-oolong/flyer`, run with Vite. It pulls from the repo and our Meetup events, so a new flyer is a refresh and not a trip to a design app. What's left is adding images and printing to PDF/PNG. So far it has produced one PNG of the December Buffalo Wild Wings Social, which I dropped into our internal Discord. Pretty silent so far. Nothing has been printed yet, and the blocker is boring: I was traveling last weekend, I'm traveling this one, and the weekend after that is my first realistic shot at taping a few flyers up around Roanoke.

There's one more reason I'm not rushing. The new year may bring some changes to the RVNUG site that I can't talk about yet. I'd rather print flyers once than reprint them. More on that soon.

---

## A small security fix

On my [vite-plugin-pwa fork](https://github.com/SHoar/vite-plugin-pwa) ([#3](https://github.com/SHoar/vite-plugin-pwa/pull/3)) I set a minimum version for `serialize-javascript` (7.1.3+, for CVE-2026-115897). A workspace override only protects me, but a floor in `package.json` protects anyone who uses the fork. Copilot's agent wrote the declaration, and I merged it after checking the lockfile.

---

## What I'd do differently

A billing alert would have caught that empty balance, and it's set up now. Building a small factory at home also reminded me that the unglamorous bits matter before the agents do. A run that isn't saved anywhere is just a spinner with amnesia. Auth that doesn't know which wedding you're in will show the wrong answers. And if Dependabot is going to open PRs while I'm asleep, I want a written note about which updates I'm willing to merge on sight.

Next up might be k3d from laptop to `*.nip.io`, tuning chunk size for the small local model, or a Dependabot triage guide. And, once the new year's changes are public, the flyer generator. I'll see which one itches first.

*— Sean, Roanoke VA*
