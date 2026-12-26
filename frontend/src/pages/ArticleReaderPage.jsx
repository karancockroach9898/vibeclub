import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Bookmark, BookOpen, Download, Share2, ThumbsUp } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Avatar from '../components/Avatar';
import Skeleton from '../components/Skeleton';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import { useToast } from '../components/Toast';

function relativeTime(value) {
  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) return '';
  const minutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60000));
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return days < 7 ? `${days}d ago` : new Date(value).toLocaleDateString();
}

function getPullQuote(content) {
  const text = String(content || '').trim();
  const sentenceEnd = text.search(/[.!?](?=\s|$)/);
  const end = sentenceEnd >= 0 ? sentenceEnd + 1 : Math.min(text.length, 180);
  return { quote: text.slice(0, end), remainder: text.slice(end).trim() };
}

export default function ArticleReaderPage() {
  const { id } = useParams();
  const { socket, user, setUser } = useAuth();
  const navigate = useNavigate();
  const showToast = useToast();
  const [article, setArticle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadArticle = useCallback(async () => {
    setError('');
    try {
      const data = await apiFetch(`/api/articles/${id}`);
      setArticle(data.article);
    } catch (err) {
      setError(err.message || 'Could not load this article.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadArticle();
  }, [loadArticle]);

  useEffect(() => {
    if (!socket) return undefined;
    const onChanged = (event) => {
      if (!event?.articleId || String(event.articleId) === String(id)) loadArticle();
    };
    socket.on('articles:changed', onChanged);
    return () => socket.off('articles:changed', onChanged);
  }, [socket, id, loadArticle]);

  async function shareArticle() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast('Article link copied.');
    } catch (err) {
      showToast(err.message || 'Could not copy the article link.', 'error');
    }
  }

  function downloadArticle() {
    const author = article.authorId?.name || 'VibeClub builder';
    const content = `# ${article.title}\n\n${author} · ${article.tag || 'Builder notes'}\n\n${article.content}\n\nSource: ${window.location.href}\n`;
    const url = URL.createObjectURL(new Blob([content], { type: 'text/markdown;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${String(article.title || 'article').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70) || 'article'}.md`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function handleBookmark() {
    if (!user) {
      navigate('/auth');
      return;
    }
    try {
      const data = await apiFetch(`/api/users/me/save-article/${id}`, { method: 'POST' });
      setUser((current) => ({ ...current, ...data }));
      showToast('Saved articles updated.');
    } catch (err) {
      showToast(err.message || 'Could not update saved articles.', 'error');
    }
  }

  async function handleUpvote() {
    if (!user) {
      navigate('/auth');
      return;
    }
    try {
      const data = await apiFetch(`/api/articles/${id}/upvote`, { method: 'POST' });
      setArticle((current) => current ? { ...current, upvotes: data.upvotes } : current);
    } catch (err) {
      showToast(err.message || 'Could not update your appreciation.', 'error');
    }
  }

  if (loading) {
    return <div className="mx-auto max-w-xl space-y-5 px-4 py-8 sm:px-6"><Skeleton className="h-6 w-32" /><Skeleton className="h-14 w-4/5" /><Skeleton className="h-96 rounded-2xl" /></div>;
  }

  if (!article) {
    return (
      <div className="mx-auto max-w-xl px-4 py-10 sm:px-6">
        <Link to="/articles" className="inline-flex items-center gap-2 text-sm font-medium text-muted hover:text-ink"><ArrowLeft size={17} />Back to articles</Link>
        <p role="alert" className="mt-6 rounded-xl border border-line bg-surface p-4 text-sm text-muted">{error || 'Article not found.'}</p>
      </div>
    );
  }

  const { quote, remainder } = getPullQuote(article.content);
  const readMinutes = Math.max(1, Math.ceil(String(article.content || '').trim().split(/\s+/).filter(Boolean).length / 220));
  const room = article.authorGroups?.[0];
  const isSaved = Boolean(user?.savedArticles?.some((savedId) => String(savedId?._id || savedId) === String(article._id)));
  const isUpvoted = Boolean(user && article.upvotes?.some((upvoter) => String(upvoter?._id || upvoter) === String(user._id)));

  return (
    <main className="mx-auto max-w-xl px-4 py-7 sm:px-6 sm:py-12">
      <div className="mb-8 flex items-center justify-between">
        <Link to="/articles" className="inline-flex items-center gap-2 text-sm font-medium text-muted hover:text-ink"><ArrowLeft size={17} strokeWidth={1.75} />All articles</Link>
      <div className="flex items-center gap-1">
        <button onClick={handleBookmark} aria-label={isSaved ? 'Remove bookmark' : 'Save article'} aria-pressed={isSaved} title={isSaved ? 'Remove bookmark' : 'Save article'} className={`inline-flex h-9 w-9 items-center justify-center rounded-full hover:bg-canvas ${isSaved ? 'text-accent' : 'text-muted hover:text-ink'}`}><Bookmark size={18} fill={isSaved ? 'currentColor' : 'none'} strokeWidth={1.75} /></button>
        <button onClick={shareArticle} aria-label="Share article" title="Share article" className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-canvas hover:text-ink"><Share2 size={18} strokeWidth={1.75} /></button>
        <button type="button" onClick={downloadArticle} aria-label="Download article as Markdown" title="Download Markdown" className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-canvas hover:text-ink"><Download size={18} strokeWidth={1.75} /></button>
      </div>
      </div>

      <article>
        <div className="flex items-center gap-3">
          <Avatar user={article.authorId} size="md" showOnline />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-ink">{article.authorId?.name || 'VibeClub builder'}</p>
            <p className="mt-0.5 text-xs text-muted">
              {article.authorId?.roleBadge || 'Builder'}{article.authorId?.location ? ` · ${article.authorId.location}` : ''}{article.createdAt ? ` · ${relativeTime(article.createdAt)}` : ''}
            </p>
          </div>
          <span className="ml-auto shrink-0 font-mono text-[10px] uppercase tracking-wide text-muted">{readMinutes} min read</span>
        </div>

        <div className="mt-7 flex flex-wrap gap-2">
          <span className="rounded-full bg-accent-soft px-3 py-1.5 text-xs font-semibold text-accent">{article.tag}</span>
        </div>
        <h1 className="mt-4 text-3xl font-bold leading-tight tracking-tight text-ink sm:text-[40px]">{article.title}</h1>

        {quote && <blockquote className="font-quote my-8 border-l-2 border-accent pl-5 text-2xl leading-snug text-ink">{quote}</blockquote>}
        {remainder && <div className="whitespace-pre-wrap break-words text-base leading-8 text-muted">{remainder}</div>}
        {!remainder && !quote && <div className="whitespace-pre-wrap break-words text-base leading-8 text-muted">{article.content}</div>}

        <div className="mt-9 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
          <div className="flex items-center gap-4 font-mono text-xs text-muted">
            <span>{article.upvotes?.length || 0} appreciations</span>
            <span>{article.comments?.length || 0} comments</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={handleUpvote} aria-pressed={isUpvoted} className={`inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-2 text-xs font-semibold ${isUpvoted ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-canvas hover:text-ink'}`}>
              <ThumbsUp size={15} strokeWidth={1.75} /> Appreciate
            </button>
            {room && (
            <Link to={`/groups/${room._id}`} className="inline-flex items-center gap-2 rounded-full bg-accent px-4 py-2.5 text-xs font-semibold text-white hover:bg-accent-hover">
              <BookOpen size={15} strokeWidth={1.75} />Knock on {article.authorId?.name?.split(' ')[0] || 'their'}’s room<ArrowUpRight size={15} strokeWidth={1.75} />
            </Link>
            )}
          </div>
        </div>
      </article>
    </main>
  );
}
