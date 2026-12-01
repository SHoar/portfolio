# Week in review: what I merged (24 Nov–1 Dec 2026)

This week split cleanly into two modes: **one enormous vertical slice** on a side project, and **a steady drumbeat of community-site hygiene** on [RVNUG/project-oolong](https://github.com/RVNUG/project-oolong). No single employer owned any of it—but the merges are real, and the git log is the receipt.

---

## At a glance

| When | Repo | Merge | Size |
|------|------|-------|------|
| 24 Nov | [vite-plugin-pwa](https://github.com/SHoar/vite-plugin-pwa) | [#3](https://github.com/SHoar/vite-plugin-pwa/pull/3) serialize-javascript CVE fix | +4 / 2 files |
| 24 Nov | [project-oolong](https://github.com/RVNUG/project-oolong) | [#598](https://github.com/RVNUG/project-oolong/pull/598) daily Dependabot | policy |
| 24 Nov | [project-oolong](https://github.com/RVNUG/project-oolong) | [#599](https://github.com/RVNUG/project-oolong/pull/599) Actions docs | +3 / 1 file |
| 27–30 Nov | [project-oolong](https://github.com/RVNUG/project-oolong) | [#603](https://github.com/RVNUG/project-oolong/pull/603)–[#611](https://github.com/RVNUG/project-oolong/pull/611) | 7 dependency PRs |
| 30 Nov | [Wedding-AI](https://github.com/SHoar/Wedding-AI) | [#33](https://github.com/SHoar/Wedding-AI/pull/33) **Major agentic system upgrade** | **+4,267 / −220, 88 files** |

---

## The big one: Wedding-AI PR #33

**Merged:** 30 Nov 2026 · **17 commits** · [SHoar/Wedding-AI#33](https://github.com/SHoar/Wedding-AI/pull/33)

I shipped the async agent Q&A path end to end in one branch—infra, auth, workers, streaming, UI fallbacks, docs, and LLM resilience—then merged it Sunday night.

**What landed, in plain language:**

- **k3d local stack** — namespace bootstrap, Postgres/Redis, ingress on `wedding.127.0.0.1.nip.io`, `k3d-up.sh` that fails if rollouts stall.
- **Bounded async jobs** — `AiAskRun`, `POST …/ask_jobs`, Sidekiq worker calling the AI service `POST /runs`.
- **Live progress** — Redis pub/sub from the Python service, a relay into ActionCable, JWT-scoped `AiAskRunChannel`.
- **UI degradation ladder** — ActionCable + poll first; on failure, SSE streaming, then synchronous `/ask`.
- **Ollama on quota errors** — OpenAI `402`/`429` triggers failover in `llm_provider.py`, not a separate product surface.

That is the kind of work I usually describe as *agent-safe*: models stay behind HTTP boundaries, runs are persisted, streams are scoped, and fallbacks are explicit.

If you want the implementation tour, I wrote a deeper post: [Three-tier streaming for long-running LLM jobs in Rails](/blog/three-tier-streaming-stack-rails-llm-jobs).

---

## Monday on RVNUG: policy + clarity

### [#598 — Schedule Dependabot npm updates daily](https://github.com/RVNUG/project-oolong/pull/598)

Weekly Monday Dependabot was batching too many npm updates at once. I merged a schedule change: **daily at 01:00 UTC** for the root site and `meetup-proxy`, keeping existing open-PR limits. Fixes [#597](https://github.com/RVNUG/project-oolong/issues/597).

**Why it matters:** security velocity without turning Tuesday into “merge twenty patches or drown.”

### [#599 — Clarify GitHub Actions feature flag and token configuration](https://github.com/RVNUG/project-oolong/pull/599)

Docs-only, but the kind of docs that prevent Slack pings at midnight:

- `FEATURE_COMMUNITY_SHOWCASE` is a **workflow variable / env value** (defaults to `false`), not something contributors should hunt for in the secrets UI.
- `GITHUB_TOKEN` is **provided by Actions**—you do not manually mint it as a repo secret.

Touchpoint: [`docs/deployment/GITHUB_ACTIONS.md`](https://github.com/RVNUG/project-oolong/blob/master/docs/deployment/GITHUB_ACTIONS.md).

---

## The Dependabot treadmill (post-#598)

After daily scheduling kicked in, the week included **seven patch/minor merges** on project-oolong:

| PR | Package bump |
|----|----------------|
| [#605](https://github.com/RVNUG/project-oolong/pull/605) | `@types/node` 26.6.6 → 26.6.11 |
| [#606](https://github.com/RVNUG/project-oolong/pull/606) | `vite` 8.3.8 → 8.4.0 |
| [#607](https://github.com/RVNUG/project-oolong/pull/607) | `@vitest/coverage-v8` 5.1.1 → 5.1.2 |
| [#608](https://github.com/RVNUG/project-oolong/pull/608) | `react-helmet-async` 3.1.0 → 3.2.0 |
| [#609](https://github.com/RVNUG/project-oolong/pull/609) | `react-router` 8.5.2 → 8.5.3 |
| [#610](https://github.com/RVNUG/project-oolong/pull/610) | `vitest` 5.1.1 → 5.1.2 |
| [#611](https://github.com/RVNUG/project-oolong/pull/611) | `@types/react` 19.3.0 → 19.3.3 |

Automated meetup event data refreshes (#600–#604) also landed; those keep [rvnug.org](https://rvnug.org) current without manual copy-paste.

** Maintainer note:** This is the new normal after #598—small, frequent merges beat a weekly avalanche.

---

## Supply chain: vite-plugin-pwa fork

### [#3 — require serialize-javascript 7.1.3+](https://github.com/SHoar/vite-plugin-pwa/pull/3)

**Merged:** 24 Nov · CVE-2026-115897 · +4 lines across `package.json` / lockfile

On my fork of [vite-plugin-pwa](https://github.com/SHoar/vite-plugin-pwa), I declared a **minimum floor** on `serialize-javascript` so consumers inherit the fix—not just my workspace `pnpm.overrides`. Copilot SWE agent co-authored the declaration; I merged after lockfile validation.

Tiny diff, correct layer: transitive deps need explicit floors when upstream lags.

---

## What the week adds up to

Three stories, one week:

1. **Platform lab** — Wedding-AI became a credible async agent runtime on k3d (PR #33).
2. **Community ops** — RVNUG got daily Dependabot, clearer CI docs, and a full patch sweep across the Vite/React toolchain.
3. **Ecosystem citizenship** — one security-focused fork merge on a PWA toolchain I actually use.

None of that showed up on a timesheet. All of it shows up in merge history—and in patterns I reuse on paid platform work: job records before streams, auth scoped to resources, dependency policy written down, CVE fixes at the package boundary.

---

## What’s next (if I write more)

From this week’s merges, natural follow-ups:

- [k3d evening: laptop to `*.nip.io`](https://github.com/SHoar/Wedding-AI/pull/33) (deploy manifests + `/cable` proxy)
- [Ollama only on quota errors](https://github.com/SHoar/Wedding-AI/commit/960039521c621e6755da546b9b11fd80acff44a2)
- [Dependabot daily without maintainer burnout](https://github.com/RVNUG/project-oolong/pull/598) (triage rules)

---

*Sean Hoar — Roanoke, VA. Platform / agent-safe systems.*