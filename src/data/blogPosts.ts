import weekInReview from '../content/blog/week-in-review-2026-11-24.md?raw';
import threeWays from '../content/blog/three-ways-to-deliver-one-ai-answer.md?raw';

export interface BlogPost {
  slug: string;
  title: string;
  summary: string;
  publishedAt: string;
  tags: string[];
  content: string;
}

export const blogPosts: BlogPost[] = [
  {
    slug: 'week-in-review-2026-11-24',
    title: 'Week in review: a wedding app, an empty OpenAI balance and a physical flyer generator',
    summary:
      'A k3d agentic RAG experiment, a near-autonomous RVNUG.org with a physical flyer generator on the way, and one tidy CVE fix.',
    publishedAt: '2026-11-30',
    tags: ['merges', 'wedding-ai', 'rvnug', 'supply-chain'],
    content: weekInReview,
  },
  {
    slug: 'three-ways-to-deliver-one-ai-answer',
    title: 'Why my wedding app has three ways to deliver one answer',
    summary:
      'Persisted runs, ActionCable plus polling, SSE, and a sync fallback: how Wedding-AI #33 delivers slow LLM answers, and what broke when the tokens ran out.',
    publishedAt: '2026-11-30',
    tags: ['rails', 'llm', 'actioncable', 'wedding-ai'],
    content: threeWays,
  },
];

export function getBlogPost(slug: string): BlogPost | undefined {
  return blogPosts.find((post) => post.slug === slug);
}
