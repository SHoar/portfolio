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
    title: 'Week in review: what I merged (24 Nov–1 Dec 2026)',
    summary:
      'Wedding-AI’s agentic upgrade, RVNUG Dependabot policy, and a supply-chain CVE fix—one week of merges across side work and community maintenance.',
    publishedAt: '2026-12-01',
    tags: ['merges', 'wedding-ai', 'rvnug', 'supply-chain'],
    content: weekInReview,
  },
  {
    slug: 'three-tier-streaming-stack-rails-llm-jobs',
    title: 'Building a three-tier streaming stack for long-running LLM jobs in Rails',
    summary:
      'Persisted jobs, ActionCable, poll shadow paths, SSE, and sync fallbacks—how Wedding-AI #33 streams agent answers without fragile request/response coupling.',
    publishedAt: '2026-12-01',
    tags: ['rails', 'llm', 'actioncable', 'wedding-ai'],
    content: threeTierStreaming,
  },
];

export function getBlogPost(slug: string): BlogPost | undefined {
  return blogPosts.find((post) => post.slug === slug);
}