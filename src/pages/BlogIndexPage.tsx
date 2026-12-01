import { Link } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faArrowRight } from '@fortawesome/free-solid-svg-icons'
import { blogPosts } from '../data/blogPosts';

function formatDate(iso: string) {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export default function BlogIndexPage() {
  const sorted = [...blogPosts].sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
  );

  return (
    <section className="pt-28 pb-20 min-h-[70vh] bg-gradient-to-br from-secondary-50 to-primary-50 dark:from-secondary-900 dark:to-secondary-950">
      <div className="container">
        <div className="text-center mb-14">
          <h1 className="section-heading text-secondary-900 dark:text-white">Writing</h1>
          <div className="section-divider" />
          <p className="text-lg text-secondary-600 dark:text-secondary-300 max-w-2xl mx-auto mt-4">
            Notes from merges, architecture, and community maintenance—same themes as the portfolio work below.
          </p>
        </div>

        <ul className="max-w-4xl mx-auto space-y-6">
          {sorted.map((post) => (
            <li key={post.slug}>
              <article className="glass-card p-6 md:p-8 hover:border-primary-400/40 dark:hover:border-primary-500/30 transition-colors">
                <time
                  dateTime={post.publishedAt}
                  className="text-sm font-semibold text-primary-600 dark:text-primary-400"
                >
                  {formatDate(post.publishedAt)}
                </time>
                <h2 className="mt-2 text-2xl md:text-3xl font-bold text-secondary-900 dark:text-white">
                  <Link
                    to={`/blog/${post.slug}`}
                    className="hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
                  >
                    {post.title}
                  </Link>
                </h2>
                <p className="mt-3 text-lg text-secondary-700 dark:text-secondary-300 leading-relaxed">
                  {post.summary}
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {post.tags.map((tag) => (
                    <span
                      key={tag}
                      className="text-xs font-semibold uppercase tracking-wide px-2.5 py-1 rounded-full bg-primary-100 text-primary-800 dark:bg-primary-900/40 dark:text-primary-200"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
                <Link to={`/blog/${post.slug}`} className="inline-flex items-center gap-2 mt-6 btn btn-primary text-sm py-3 px-6">
                  Read post
                  <FontAwesomeIcon icon={faArrowRight} className="text-sm" aria-hidden />
                </Link>
              </article>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}