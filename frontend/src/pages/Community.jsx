import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, Users, UserPlus, UserMinus, MessageSquare, Send, Loader2, Plus } from 'lucide-react';
import api, { assetUrl, getErrorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import { timeAgo } from '../utils/date';

const initials = (name = '') =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0])
    .join('')
    .toUpperCase();

const Community = () => {
  const toast = useToast();
  const [searchParams] = useSearchParams();
  const highlightedPost = searchParams.get('post') || '';
  const postRefs = useRef({});

  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);

  const [posts, setPosts] = useState([]);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [postForm, setPostForm] = useState({ title: '', content: '' });
  const [creating, setCreating] = useState(false);
  const [commentDrafts, setCommentDrafts] = useState({});

  const loadPosts = useCallback(async () => {
    try {
      const { data } = await api.get('/community/forum');
      setPosts(data.posts || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoadingPosts(false);
    }
  }, [toast]);

  useEffect(() => {
    loadPosts();
  }, [loadPosts]);

  useEffect(() => {
    if (!highlightedPost || loadingPosts) return;
    const node = postRefs.current[highlightedPost];
    if (node) {
      node.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [highlightedPost, loadingPosts, posts]);

  const search = async (e) => {
    e?.preventDefault();
    const q = query.trim();
    if (!q) {
      setResults([]);
      setSearched(false);
      return;
    }
    setSearching(true);
    try {
      const { data } = await api.get('/community/search', { params: { query: q, sort: sortBy } });
      setResults(Array.isArray(data) ? data : []);
      setSearched(true);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSearching(false);
    }
  };

  const toggleFollow = async (target) => {
    const targetId = target._id;
    const wasFollowing = Boolean(target.isFollowing);
    setResults((list) =>
      list.map((u) => (u._id === targetId ? { ...u, isFollowing: !wasFollowing } : u))
    );
    try {
      const { data } = await api.post(`/community/${targetId}/follow`);
      setResults((list) =>
        list.map((u) => (u._id === targetId ? { ...u, isFollowing: data.isFollowing } : u))
      );
      toast.success(data.isFollowing ? `Following ${target.name}` : `Unfollowed ${target.name}`);
    } catch (err) {
      setResults((list) =>
        list.map((u) => (u._id === targetId ? { ...u, isFollowing: wasFollowing } : u))
      );
      toast.error(getErrorMessage(err));
    }
  };

  const createPost = async (e) => {
    e.preventDefault();
    if (!postForm.title.trim() || !postForm.content.trim()) {
      toast.error('Add a title and some content');
      return;
    }
    setCreating(true);
    try {
      const { data } = await api.post('/community/forum', {
        title: postForm.title.trim(),
        content: postForm.content.trim(),
      });
      setPosts((list) => [data, ...list]);
      setPostForm({ title: '', content: '' });
      toast.success('Post published');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setCreating(false);
    }
  };

  const addComment = async (post) => {
    const message = (commentDrafts[post._id] || '').trim();
    if (!message) return;
    try {
      const { data } = await api.post(`/community/forum/${post._id}/comment`, { message });
      setPosts((list) => list.map((p) => (p._id === post._id ? data : p)));
      setCommentDrafts((drafts) => ({ ...drafts, [post._id]: '' }));
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="eyebrow">Stronger together</p>
        <h2 className="display mt-2 text-4xl text-body">Community</h2>
        <p className="mt-2 text-sm text-muted">Find training partners, follow their progress and share what works.</p>
      </div>

      <div className="glass corner-accent card-pad">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gold/10 text-gold">
            <Users size={20} />
          </span>
          <div>
            <h3 className="font-display text-lg font-semibold uppercase tracking-wide text-body">Find athletes</h3>
            <p className="text-[11px] text-muted">Search public profiles by name or email.</p>
          </div>
        </div>

        <form onSubmit={search} className="mt-5 flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input
              className="input pl-10"
              placeholder="Search athletes…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search athletes"
            />
          </div>
          <select className="select sm:w-48" value={sortBy} onChange={(e) => setSortBy(e.target.value)} aria-label="Sort results">
            <option value="newest">Newest</option>
            <option value="most-active">Most followed</option>
            <option value="alphabetical">A → Z</option>
          </select>
          <button type="submit" className="btn-gold shrink-0" disabled={searching}>
            {searching ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />} Search
          </button>
        </form>

        {searched && results.length === 0 && !searching && (
          <p className="mt-4 text-sm text-muted">No public athletes matched “{query}”.</p>
        )}

        {results.length > 0 && (
          <div className="mt-4 divide-y divide-line/10">
            {results.map((athlete) => (
              <div key={athlete._id} className="flex items-center gap-3 py-3">
                {athlete.avatar ? (
                  <img src={assetUrl(athlete.avatar)} alt={athlete.name} className="h-10 w-10 rounded-full border border-line/30 object-cover" />
                ) : (
                  <span className="flex h-10 w-10 items-center justify-center rounded-full border border-line/30 bg-gold/10 font-display text-sm text-gold">
                    {initials(athlete.name)}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <Link to={`/app/community/${athlete._id}`} className="block truncate text-sm font-medium text-body hover:text-gold">
                    {athlete.name}
                  </Link>
                  <p className="text-[11px] text-muted">
                    {athlete.username ? `@${athlete.username} · ` : ''}
                    {athlete.goal === 'lose' ? 'Cutting' : athlete.goal === 'gain' ? 'Building' : 'Maintaining'} ·{' '}
                    {athlete.followers?.length || 0} followers
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleFollow(athlete)}
                  className={athlete.isFollowing ? 'btn-ghost !px-3 !py-2 !text-[11px]' : 'btn-gold !px-3 !py-2 !text-[11px]'}
                >
                  {athlete.isFollowing ? <UserMinus size={14} /> : <UserPlus size={14} />}
                  {athlete.isFollowing ? 'Unfollow' : 'Follow'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <div className="glass min-w-0 card-pad h-fit">
          <h3 className="font-display text-lg font-semibold uppercase tracking-wide text-body">Share with the board</h3>
          <p className="mt-1 text-[11px] text-muted">Ask a question or drop a win.</p>
          <form onSubmit={createPost} className="mt-4 space-y-3">
            <input
              className="input"
              placeholder="Post title"
              value={postForm.title}
              onChange={(e) => setPostForm({ ...postForm, title: e.target.value })}
              aria-label="Post title"
            />
            <textarea
              className="input min-h-[110px]"
              placeholder="What's on your mind?"
              value={postForm.content}
              onChange={(e) => setPostForm({ ...postForm, content: e.target.value })}
              aria-label="Post content"
            />
            <button type="submit" className="btn-gold w-full" disabled={creating}>
              {creating ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />} Publish post
            </button>
          </form>
        </div>

        <div className="min-w-0 space-y-3">
          <div className="flex items-center justify-between gap-2 px-1">
            <h3 className="min-w-0 font-display text-lg font-semibold uppercase tracking-wide text-body">Forum board</h3>
            <span className="shrink-0 text-[11px] text-muted">{posts.length} posts</span>
          </div>

          {loadingPosts ? (
            <div className="glass p-6 text-center text-sm text-muted">Loading posts…</div>
          ) : posts.length === 0 ? (
            <div className="glass card-pad text-center">
              <MessageSquare size={26} className="mx-auto text-gold/40" />
              <p className="mt-3 text-sm text-muted">No posts yet. Start the conversation.</p>
            </div>
          ) : (
            posts.map((post) => (
              <article
                key={post._id}
                ref={(el) => { postRefs.current[post._id] = el; }}
                className={`glass card-pad ${highlightedPost === post._id ? 'ring-2 ring-gold' : ''}`}
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gold/10 font-display text-xs text-gold">
                    {initials(post.author?.name)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-body">{post.title}</p>
                    <p className="text-[11px] text-muted">
                      {post.author?._id ? (
                        <Link to={`/app/community/${post.author._id}`} className="hover:text-gold">
                          {post.author.name || 'Athlete'}
                        </Link>
                      ) : (
                        post.author?.name || 'Athlete'
                      )}{' '}
                      · {timeAgo(post.createdAt)}
                    </p>
                  </div>
                </div>
                <p className="mt-3 break-words text-xs leading-relaxed text-body/90 [overflow-wrap:anywhere]">{post.content}</p>

                {(post.comments || []).length > 0 && (
                  <div className="mt-3 space-y-2 border-t border-line/10 pt-3">
                    {post.comments.map((comment) => (
                      <p key={comment._id} className="break-words text-[11px] leading-relaxed text-muted [overflow-wrap:anywhere]">
                        <span className="font-medium text-body">{comment.author?.name || 'Athlete'}:</span>{' '}
                        {comment.message}
                      </p>
                    ))}
                  </div>
                )}

                <div className="mt-3 flex min-w-0 gap-2">
                  <input
                    className="input min-w-0 flex-1 !py-2 !text-xs"
                    placeholder="Write a comment…"
                    value={commentDrafts[post._id] || ''}
                    onChange={(e) => setCommentDrafts((drafts) => ({ ...drafts, [post._id]: e.target.value }))}
                    onKeyDown={(e) => e.key === 'Enter' && addComment(post)}
                    aria-label={`Comment on ${post.title}`}
                  />
                  <button
                    type="button"
                    className="btn-ghost shrink-0 !px-3 !py-2"
                    onClick={() => addComment(post)}
                    aria-label="Send comment"
                  >
                    <Send size={14} />
                  </button>
                </div>
              </article>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default Community;
