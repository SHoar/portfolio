# Week in review: I built a wedding app six months after my wedding

I keep hearing about "software factories" and "agentic factories," so I decided to build a small one at home. The plan was a local Kubernetes (k3d) agentic RAG system. For the idea, I took a one-shot clone of Zola that didn't work out and turned it into a wedding planner. I've been married six months, so the timing is perfect.

That project is [Wedding-AI](https://github.com/SHoar/Wedding-AI). On Sunday night I merged a 4,267-line PR into it: 88 files, 17 commits. Sixteen of those commits landed in about 35 minutes with Cursor next to me. The rest of the week was quieter, but I'm just as proud of it.

---

## The big one: Wedding-AI #33

The goal was to answer wedding questions asynchronously, so nobody stares at a spinner. What landed:

- **A k3d stack** at `wedding.127.0.0.1.nip.io`. `k3d-up.sh` fails loudly if a rollout stalls, because silent success is worse than an error.
- **Async Q&A jobs.** Rails saves a run, Sidekiq picks it up, and the Python AI service does the thinking.
- **Live progress** through Redis and ActionCable, with JWT auth scoped per wedding.
- **A fallback ladder in the UI:** ActionCable plus polling, then SSE, then a plain synchronous call.
- **Ollama as a backup LLM** when OpenAI returns a `402` or `429`.

I explain how the pieces fit in [the streaming post](/blog/three-tier-streaming-stack-rails-llm-jobs).

## The part where it broke

The first real failure of the week wasn't code. It was my OpenAI account. I fired up the app, asked it a question, and `gpt-5-nano` told me I was out of credits. I'd assumed I was on a $30 refresh schedule. I hadn't touched the project in six months, so I have no idea what changed, and I still don't. I'm going to dig through the platform dashboard to find out whether it was a billing setting, a lapsed plan, or something I'm misreading.

What I do know is that the 402/429 path I'd treated as a theoretical edge case became the most realistic test of the whole system. That's why Ollama is now the failover: when OpenAI says no, a local Gemma model picks up the question. I'd rather not have found out the hard way. But I'm glad the fallback ladder was already built to survive it.

*Open question: which setting in my OpenAI platform account quietly changed? I'll report back.*

---

## RVNUG.org: almost running itself

The part of this week I'm happiest about is [RVNUG.org](https://rvnug.org). Meetup data refreshes land on their own, Dependabot opens its PRs, and I mostly review and merge. The backlog is aimed at winning membership back to pre-COVID levels. Fingers crossed.

This week on [project-oolong](https://github.com/RVNUG/project-oolong):

- **Dependabot went daily ([#598](https://github.com/RVNUG/project-oolong/pull/598)).** Monday batches were turning into "merge twenty PRs or drown." Seven small merges followed, including `vite`, `vitest` and `react-router`. Small and frequent beats big and scary.
- **Docs for the midnight question ([#599](https://github.com/RVNUG/project-oolong/pull/599)).** `FEATURE_COMMUNITY_SHOWCASE` is a workflow variable, and `GITHUB_TOKEN` comes from Actions, so neither is a secret you create. Three lines of docs will save a future contributor some confusion.

### Next up: a flyer you can hold

The next feature is a **physical flyer**, and I built a small tool for it. It's a local page builder in `project-oolong/flyer`, run with Vite. It pulls from the repo and our Meetup events, so a new flyer is a refresh and not a trip to a design app. So far it has produced one PNG, which went into our internal Discord. Nothing has been printed yet, and the blocker is boring: I was traveling last weekend, I'm traveling this one, and the weekend after that is my first realistic shot at taping a few flyers up around Roanoke.

There's one more reason I'm not rushing. The new year may bring some changes to the RVNUG site that I can't talk about yet. I'd rather print flyers once than reprint them. More on that soon.

---

## One CVE, four lines

On my [vite-plugin-pwa fork](https://github.com/SHoar/vite-plugin-pwa) ([#3](https://github.com/SHoar/vite-plugin-pwa/pull/3)) I set a minimum version for `serialize-javascript` (7.1.3+, for CVE-2026-115897). A workspace override only protects my machine, but a floor in `package.json` protects anyone who uses the fork. Copilot's agent wrote the declaration, and I merged it after checking the lockfile.

---

None of this was on a timesheet, but it will all show up in my paid work: a saved record before every stream, auth scoped to the resource, dependency policy written down. I'll write about whichever one itches first.

*— Sean, Roanoke VA*
