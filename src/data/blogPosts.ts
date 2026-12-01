import weekInReview from '../content/blog/week-in-review-2026-11-24.md?raw';
import threeTierStreaming from '../content/blog/three-tier-streaming-stack-rails-llm-jobs.md?raw';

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
    title: 'Week in review: I built a wedding app six months after my wedding',
    summary:
      'A k3d agentic RAG experiment, an OpenAI account mystery, and an RVNUG site that mostly runs itself.',
    publishedAt: '2026-11-30',
    tags: ['merges', 'wedding-ai', 'rvnug', 'supply-chain'],
    content: weekInReview,
  },
  {
    slug: 'three-tier-streaming-stack-rails-llm-jobs',
    title: 'Why my wedding app has three ways to deliver one answer',
    summary:
      'Persisted runs, ActionCable, polling, SSE, and a sync fallback, and what happened when OpenAI ran out of credits.',
    publishedAt: '2026-11-30',
    tags: ['rails', 'llm', 'actioncable', 'wedding-ai'],
    content: threeTierStreaming,
  },
];

export function getBlogPost(slug: string): BlogPost | undefined {
  return blogPosts.find((post) => post.slug === slug);
}
