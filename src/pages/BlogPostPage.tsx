import { Link, Navigate, useParams } from 'react-router-dom';
import MarkdownArticle from '../components/blog/MarkdownArticle';
import { blogPosts, getBlogPost } from '../data/blogPosts';

function formatDate(iso: string) {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export default function BlogPostPage() {
  const { slug } = useParams<{ slug: string }>();
  const post = slug ? getBlogPost(slug) : undefined;

  if (!post) {
    return <Navigate to="/blog" replace />;
  }

  const related = blogPosts.filter((p) => p.slug !== post.slug).slice(0, 2);

  return (
    <article className="pt-28 pb-20 bg-gradient-to-br from-secondary-50 to-primary-50 dark:from-secondary-900 dark:to-secondary-950">
      <div className="container max-w-4xl">
        <nav className="mb-8 text-sm font-medium" aria-label="Breadcrumb">
          <Link to="/blog" className="text-primary-600 dark:text-primary-400 hover:underline">
            Writing
          </Link>
          <span className="mx-2 text-secondary-400">/</span>
          <span className="text-secondary-600 dark:text-secondary-400">{post.title}</span>
        </nav>

        <header className="mb-10 text-center md:text-left">
          <time dateTime={post.publishedAt} className="text-sm font-semibold text-primary-600 dark:text-primary-400">
            {formatDate(post.publishedAt)}
          </time>
          <h1 className="mt-2 text-3xl md:text-5xl font-bold text-secondary-900 dark:text-white leading-tight">
            {post.title}
          </h1>
          <p className="mt-4 text-lg text-secondary-600 dark:text-secondary-300 max-w-3xl">{post.summary}</p>
        </header>

        <div className="glass-card p-6 md:p-10 lg:p-12">
          <MarkdownArticle markdown={post.content} />
        </div>

        {related.length > 0 && (
          <aside className="mt-12">
            <h2 className="text-xl font-bold text-secondary-900 dark:text-white mb-4">More posts</h2>
            <ul className="space-y-3">
              {related.map((other) => (
                <li key={other.slug}>
                  <Link
                    to={`/blog/${other.slug}`}
                    className="text-primary-600 dark:text-primary-400 font-semibold hover:underline"
                  >
                    {other.title}
                  </Link>
                </li>
              ))}
            </ul>
          </aside>
        )}

        <div className="mt-12 flex flex-wrap gap-4 justify-center md:justify-start">
          <Link to="/blog" className="btn btn-outline border-secondary-300 text-secondary-800 dark:border-secondary-600 dark:text-secondary-100">
            All posts
          </Link>
          <Link to="/" className="btn btn-primary">
            Back to portfolio
          </Link>
        </div>
      </div>
    </article>
  );
}