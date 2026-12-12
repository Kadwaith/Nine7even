import {
  Bookmark,
  ExternalLink,
  Flag,
  Heart,
  MessageCircle,
  Plus,
  Send,
  Sparkles,
  Upload,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/common/Badge';
import { Breadcrumb } from '@/components/common/Breadcrumb';
import { Button } from '@/components/common/Button';
import { SeoHead } from '@/components/common/SeoHead';
import { SpotlightCard } from '@/components/common/SpotlightCard';
import { useCatalog } from '@/hooks/useCatalog';
import { useCustomerAuth } from '@/hooks/useCustomerAuth';
import {
  type CollectiveSnapshot,
  addPostComment,
  createCommunityPost,
  fetchCollectiveSnapshot,
  fetchPostComments,
  submitCommunityReport,
  toggleCommunitySave,
  toggleCreatorFollow,
  togglePostLike,
  uploadCommunityMedia,
} from '@/services/communityService';
import type { CommunityComment, CommunityPostCategory } from '@/types';
import { cn } from '@/utils/cn';

const CATEGORY_TABS: Array<{ key: 'all' | CommunityPostCategory; label: string }> = [
  { key: 'all', label: 'All Feed' },
  { key: 'design', label: 'Designs' },
  { key: 'lookbook', label: 'Lookbooks' },
  { key: 'story', label: 'Stories' },
  { key: 'collab', label: 'Collabs' },
];

export function CollectivePage() {
  const { user, communityProfile } = useCustomerAuth();
  const { products } = useCatalog();
  const [snapshot, setSnapshot] = useState<CollectiveSnapshot>({
    migrationPending: false,
    profiles: [],
    featuredCreators: [],
    posts: [],
    approvedDesigns: [],
    followingCreatorIds: [],
  });
  const [isLoading, setIsLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState<'all' | CommunityPostCategory>('all');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [composerOpen, setComposerOpen] = useState(false);
  const [postTitle, setPostTitle] = useState('');
  const [postCaption, setPostCaption] = useState('');
  const [postCategory, setPostCategory] = useState<CommunityPostCategory>('story');
  const [postImageUrl, setPostImageUrl] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [isPosting, setIsPosting] = useState(false);

  const [openCommentsPostId, setOpenCommentsPostId] = useState<string | null>(null);
  const [commentsMap, setCommentsMap] = useState<Record<string, CommunityComment[]>>({});
  const [commentDraft, setCommentDraft] = useState('');

  const reload = useCallback(async () => {
    try {
      const next = await fetchCollectiveSnapshot();
      setSnapshot(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Collective feed.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void fetchCollectiveSnapshot()
      .then((data) => {
        if (active) setSnapshot(data);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load Collective.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    setError(null);
    try {
      const url = await uploadCommunityMedia(file, 'posts');
      setPostImageUrl(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsPosting(true);
    setError(null);
    try {
      await createCommunityPost({
        title: postTitle,
        caption: postCaption,
        imageUrl: postImageUrl,
        category: postCategory,
      });
      setPostTitle('');
      setPostCaption('');
      setPostImageUrl('');
      setComposerOpen(false);
      setNotice('Published to NINE7EVEN® Collective.');
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish post.');
    } finally {
      setIsPosting(false);
    }
  };

  const handleOpenComments = async (postId: string) => {
    if (openCommentsPostId === postId) {
      setOpenCommentsPostId(null);
      return;
    }
    setOpenCommentsPostId(postId);
    const list = await fetchPostComments(postId);
    setCommentsMap((prev) => ({ ...prev, [postId]: list }));
  };

  const handleAddComment = async (postId: string) => {
    if (!commentDraft.trim()) return;
    setError(null);
    try {
      await addPostComment(postId, commentDraft);
      setCommentDraft('');
      const [list] = await Promise.all([fetchPostComments(postId), reload()]);
      setCommentsMap((prev) => ({ ...prev, [postId]: list }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to post comment.');
    }
  };

  const handleReport = async (targetType: 'post' | 'design', targetId: string) => {
    const reason = window.prompt('Describe why you are reporting this content (min 4 chars):');
    if (!reason || reason.trim().length < 4) return;
    setError(null);
    try {
      await submitCommunityReport({ targetType, targetId, reason });
      setNotice('Report sent to moderation team.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit report.');
    }
  };

  const filteredPosts = snapshot.posts.filter((p) =>
    activeCategory === 'all' ? true : p.category === activeCategory
  );

  return (
    <div className="flex flex-col">
      <SeoHead
        title="NINE7EVEN® Collective — Independent Creators & Community"
        description="Discover independent fashion creators, community stories, design showcases, and open collaborations inside the NINE7EVEN® Collective."
        canonicalPath="/collective"
      />

      {/* Editorial Community Hero */}
      <section className="border-b border-brand-border bg-brand-black px-6 py-16 text-brand-white lg:px-16 lg:py-24">
        <div className="mx-auto max-w-360 space-y-6">
          <Breadcrumb
            items={[{ label: 'HOME', to: '/' }, { label: 'NINE7EVEN COLLECTIVE' }]}
            inverted
          />
          <div className="grid grid-cols-1 items-end gap-8 lg:grid-cols-[1.4fr_0.8fr]">
            <div className="space-y-4">
              <p className="font-display inline-flex items-center gap-2 text-xs font-bold tracking-[0.2em] uppercase text-brand-grey">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>NINE7EVEN® Collective</span>
              </p>
              <h1 className="font-display text-4xl leading-none font-black uppercase tracking-tight sm:text-5xl lg:text-6xl">
                BUILT WITH INDEPENDENT VOICES.
              </h1>
              <p className="max-w-2xl text-sm leading-relaxed text-brand-white/80 lg:text-base">
                An open creative studio uniting graphic artists, textile designers, stylists, and
                community voices. Submit original silhouettes or artwork, earn transparent
                per-agreement royalties, and shape upcoming NINE7EVEN drops.
              </p>
            </div>

            <div className="flex flex-wrap gap-3 lg:justify-end">
              <Link
                to={user ? '/collective/creator' : '/account'}
                className="font-display inline-flex h-12 items-center bg-brand-white px-6 text-xs font-bold tracking-[0.06em] uppercase text-brand-black transition-colors hover:bg-brand-offwhite"
              >
                {user ? 'Open Creator Portal' : 'Join the Collective'}
              </Link>
              <Link
                to="/community"
                className="font-display inline-flex h-12 items-center border border-white/30 px-6 text-xs font-bold tracking-[0.06em] uppercase text-brand-white transition-colors hover:bg-white/10"
              >
                Explore Community
              </Link>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto w-full max-w-360 space-y-14 px-6 py-12 lg:px-16 lg:py-16">
        {snapshot.migrationPending && (
          <div
            role="status"
            className="border border-amber-400 bg-amber-50 p-4 text-xs text-amber-950"
          >
            <strong>Community database tables pending setup:</strong> Run{' '}
            <code>supabase/migrations_master_v2.sql</code> in Supabase SQL Editor to enable live
            Collective posts, creator portals, and royalties.
          </div>
        )}

        {error && (
          <div role="alert" className="border border-brand-black bg-brand-offwhite p-4 text-xs">
            {error}
          </div>
        )}
        {notice && (
          <div
            role="status"
            className="border border-brand-black bg-brand-white p-4 text-xs font-medium"
          >
            {notice}
          </div>
        )}

        {/* Featured Creators */}
        <section aria-labelledby="featured-creators-heading" className="space-y-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2
                id="featured-creators-heading"
                className="font-display text-xl font-black uppercase tracking-tight text-brand-black lg:text-2xl"
              >
                Independent Designers &amp; Creators
              </h2>
              <p className="text-xs text-brand-muted">
                Follow artists contributing artwork, capsules, and editorial lookbooks.
              </p>
            </div>
            <Link
              to="/collective/creator"
              className="font-display text-xs font-bold uppercase underline underline-offset-4 text-brand-black"
            >
              Apply as Creator
            </Link>
          </div>

          {isLoading ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-44 animate-pulse bg-brand-surface" />
              ))}
            </div>
          ) : snapshot.featuredCreators.length === 0 ? (
            <div className="border border-brand-border bg-brand-surface p-6 text-sm text-brand-muted">
              No creators featured yet. Apply via the{' '}
              <Link to="/collective/creator" className="font-bold text-brand-black underline">
                Creator Portal
              </Link>{' '}
              to become one of our founding NINE7EVEN® Collective artists.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {snapshot.featuredCreators.slice(0, 8).map((creator) => {
                const isFollowing = snapshot.followingCreatorIds.includes(creator.userId);
                const isMe = user?.id === creator.userId;
                return (
                  <SpotlightCard key={creator.userId} className="p-5">
                    <div className="flex h-full flex-col justify-between gap-4">
                      <div className="space-y-3">
                        <div className="flex items-center gap-3">
                          {creator.avatarUrl ? (
                            <img
                              src={creator.avatarUrl}
                              alt={creator.displayName}
                              className="h-12 w-12 rounded-full border border-brand-border object-cover"
                            />
                          ) : (
                            <div className="font-display flex h-12 w-12 items-center justify-center rounded-full bg-brand-black text-sm font-black uppercase text-brand-white">
                              {creator.displayName.slice(0, 2)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <Link
                              to={`/collective/creators/${creator.handle}`}
                              className="font-display block truncate text-sm font-extrabold uppercase text-brand-black hover:underline"
                            >
                              {creator.displayName}
                            </Link>
                            <p className="truncate text-xs text-brand-muted">@{creator.handle}</p>
                          </div>
                        </div>

                        {creator.bio && (
                          <p className="line-clamp-2 text-xs leading-relaxed text-brand-muted">
                            {creator.bio}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 border-t border-brand-border pt-3">
                        <Badge tone={creator.role === 'creator' ? 'dark' : 'muted'}>
                          {creator.role === 'creator' ? 'Creator' : 'Featured'}
                        </Badge>
                        {!isMe && user && (
                          <button
                            type="button"
                            onClick={() =>
                              void toggleCreatorFollow(creator.userId, isFollowing).then(reload)
                            }
                            className={cn(
                              'font-display inline-flex cursor-pointer items-center gap-1 rounded-xs border px-2.5 py-1 text-[10px] font-bold uppercase transition-colors',
                              isFollowing
                                ? 'border-brand-black bg-brand-black text-brand-white'
                                : 'border-brand-border text-brand-black hover:border-brand-black'
                            )}
                          >
                            {isFollowing ? (
                              <>
                                <UserCheck className="h-3 w-3" aria-hidden="true" />
                                <span>Following</span>
                              </>
                            ) : (
                              <>
                                <UserPlus className="h-3 w-3" aria-hidden="true" />
                                <span>Follow</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  </SpotlightCard>
                );
              })}
            </div>
          )}
        </section>

        {/* Design Showcases */}
        <section
          id="design-showcases"
          aria-labelledby="design-showcase-heading"
          className="space-y-6"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2
                id="design-showcase-heading"
                className="font-display text-xl font-black uppercase tracking-tight text-brand-black lg:text-2xl"
              >
                Design Showcases
              </h2>
              <p className="text-xs text-brand-muted">
                Creator-designed silhouettes, textiles, and capsule releases curated with
                NINE7EVEN®.
              </p>
            </div>
            <Link
              to="/collective/creator"
              className="font-display text-xs font-bold uppercase underline underline-offset-4 text-brand-black"
            >
              Submit Concept
            </Link>
          </div>

          {snapshot.approvedDesigns.length === 0 ? (
            <div className="border border-brand-border bg-brand-surface p-6 text-sm text-brand-muted">
              No published Design Showcases yet. Curated creator capsules and studio pieces will
              showcase here alongside direct product links.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {snapshot.approvedDesigns.map((design) => {
                const linkedProduct = design.assignedProductId
                  ? products.find((p) => p.id === design.assignedProductId)
                  : undefined;
                return (
                  <SpotlightCard key={design.id}>
                    <article className="flex h-full flex-col">
                      {design.mockupUrls[0] && (
                        <div className="aspect-4/3 overflow-hidden bg-brand-surface">
                          <img
                            src={design.mockupUrls[0]}
                            alt={design.title}
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                        </div>
                      )}
                      <div className="flex flex-1 flex-col justify-between gap-3 p-5">
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <Badge tone="muted">{design.category}</Badge>
                            {design.creator && (
                              <Link
                                to={`/collective/creators/${design.creator.handle}`}
                                className="text-xs font-semibold text-brand-muted hover:text-brand-black hover:underline"
                              >
                                by @{design.creator.handle}
                              </Link>
                            )}
                          </div>
                          <h3 className="font-display text-base font-black uppercase text-brand-black">
                            {design.title}
                          </h3>
                          {design.conceptNotes && (
                            <p className="line-clamp-2 text-xs text-brand-muted">
                              {design.conceptNotes}
                            </p>
                          )}
                        </div>

                        {linkedProduct && (
                          <Link
                            to={`/products/${linkedProduct.slug}`}
                            className="font-display inline-flex items-center gap-1.5 border-t border-brand-border pt-3 text-xs font-bold uppercase text-brand-black hover:underline"
                          >
                            <span>Shop Released Piece: {linkedProduct.name}</span>
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        )}
                      </div>
                    </article>
                  </SpotlightCard>
                );
              })}
            </div>
          )}
        </section>

        {/* Community Feed & Stories */}
        <section aria-labelledby="collective-feed-heading" className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-brand-border pb-4">
            <div>
              <h2
                id="collective-feed-heading"
                className="font-display text-xl font-black uppercase tracking-tight text-brand-black lg:text-2xl"
              >
                Community Stories &amp; Lookbooks
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {CATEGORY_TABS.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveCategory(tab.key)}
                  className={cn(
                    'font-display cursor-pointer rounded-xs border px-3 py-1.5 text-[11px] font-bold uppercase transition-colors',
                    activeCategory === tab.key
                      ? 'border-brand-black bg-brand-black text-brand-white'
                      : 'border-brand-border bg-brand-white text-brand-black hover:border-brand-black'
                  )}
                >
                  {tab.label}
                </button>
              ))}

              {user && !communityProfile?.isSuspended && (
                <Button size="sm" onClick={() => setComposerOpen((prev) => !prev)} className="ml-1">
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{composerOpen ? 'Close' : 'New Post'}</span>
                </Button>
              )}
            </div>
          </div>

          {composerOpen && (
            <form
              onSubmit={handleCreatePost}
              className="space-y-4 border border-brand-black bg-brand-surface p-6"
            >
              <h3 className="font-display text-sm font-extrabold uppercase">
                Publish to NINE7EVEN® Collective
              </h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="font-display mb-1 block text-xs font-bold uppercase">
                    Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={postTitle}
                    onChange={(e) => setPostTitle(e.target.value)}
                    placeholder="Drop 09 Street Styling / Concept Notes"
                    className="w-full rounded-xs border border-brand-border bg-brand-white px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                  />
                </div>
                <div>
                  <label className="font-display mb-1 block text-xs font-bold uppercase">
                    Category
                  </label>
                  <select
                    value={postCategory}
                    onChange={(e) => setPostCategory(e.target.value as CommunityPostCategory)}
                    className="w-full rounded-xs border border-brand-border bg-brand-white px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                  >
                    <option value="story">Story</option>
                    <option value="lookbook">Lookbook</option>
                    <option value="design">Design</option>
                    <option value="collab">Collab</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="font-display mb-1 block text-xs font-bold uppercase">
                    Caption
                  </label>
                  <textarea
                    rows={3}
                    value={postCaption}
                    onChange={(e) => setPostCaption(e.target.value)}
                    className="w-full rounded-xs border border-brand-border bg-brand-white px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="font-display mb-1 block text-xs font-bold uppercase">
                    Visual / Lookbook Image
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="font-display inline-flex cursor-pointer items-center gap-1.5 rounded-xs border border-brand-black bg-brand-white px-3 py-2 text-xs font-bold uppercase hover:bg-brand-offwhite">
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isUploading ? 'Uploading...' : 'Upload Media'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        disabled={isUploading}
                        onChange={(e) => void handleImageUpload(e)}
                        className="sr-only"
                      />
                    </label>
                    <input
                      type="text"
                      value={postImageUrl}
                      onChange={(e) => setPostImageUrl(e.target.value)}
                      placeholder="Or paste image URL"
                      className="min-w-0 flex-1 rounded-xs border border-brand-border bg-brand-white px-3 py-2 text-xs focus:border-brand-black focus:outline-none"
                    />
                  </div>
                </div>
              </div>
              <div className="flex justify-end">
                <Button type="submit" size="sm" disabled={isPosting}>
                  {isPosting ? 'Publishing...' : 'Publish Post'}
                </Button>
              </div>
            </form>
          )}

          {filteredPosts.length === 0 ? (
            <div className="border border-brand-border bg-brand-surface p-8 text-sm text-brand-muted">
              No posts in this feed yet. Sign in to publish the first lookbook frame or story.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {filteredPosts.map((post) => {
                const postComments = commentsMap[post.id] ?? [];
                return (
                  <SpotlightCard key={post.id}>
                    <article className="flex h-full flex-col justify-between">
                      <div>
                        {post.imageUrl && (
                          <div className="aspect-4/3 overflow-hidden bg-brand-surface">
                            <img
                              src={post.imageUrl}
                              alt={post.title}
                              loading="lazy"
                              className="h-full w-full object-cover"
                            />
                          </div>
                        )}
                        <div className="space-y-2 p-5">
                          <div className="flex items-center justify-between gap-2">
                            <Badge tone="muted">{post.category}</Badge>
                            {post.author && (
                              <Link
                                to={`/collective/creators/${post.author.handle}`}
                                className="text-xs font-medium text-brand-muted hover:text-brand-black hover:underline"
                              >
                                @{post.author.handle}
                              </Link>
                            )}
                          </div>
                          <h3 className="font-display text-base font-black uppercase text-brand-black">
                            {post.title}
                          </h3>
                          {post.caption && (
                            <p className="text-xs leading-relaxed text-brand-muted">
                              {post.caption}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="space-y-3 border-t border-brand-border px-5 py-3">
                        <div className="flex items-center justify-between text-xs text-brand-muted">
                          <div className="flex items-center gap-4">
                            <button
                              type="button"
                              onClick={() => {
                                if (!user) {
                                  setError('Sign in to like posts.');
                                  return;
                                }
                                void togglePostLike(post.id, Boolean(post.likedByMe)).then(reload);
                              }}
                              className={cn(
                                'inline-flex cursor-pointer items-center gap-1 hover:text-brand-black',
                                post.likedByMe && 'font-bold text-brand-black'
                              )}
                            >
                              <Heart
                                className={cn('h-3.5 w-3.5', post.likedByMe && 'fill-current')}
                                aria-hidden="true"
                              />
                              <span>{post.likesCount ?? 0}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => void handleOpenComments(post.id)}
                              className="inline-flex cursor-pointer items-center gap-1 hover:text-brand-black"
                            >
                              <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{post.commentsCount ?? 0}</span>
                            </button>
                          </div>

                          <div className="flex items-center gap-3">
                            {user && (
                              <>
                                <button
                                  type="button"
                                  aria-label="Save post"
                                  onClick={() =>
                                    void toggleCommunitySave(
                                      'post',
                                      post.id,
                                      Boolean(post.savedByMe)
                                    ).then(reload)
                                  }
                                  className={cn(
                                    'cursor-pointer hover:text-brand-black',
                                    post.savedByMe && 'text-brand-black'
                                  )}
                                >
                                  <Bookmark
                                    className={cn('h-3.5 w-3.5', post.savedByMe && 'fill-current')}
                                    aria-hidden="true"
                                  />
                                </button>
                                <button
                                  type="button"
                                  aria-label="Report post"
                                  onClick={() => void handleReport('post', post.id)}
                                  className="cursor-pointer hover:text-brand-black"
                                >
                                  <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>

                        {openCommentsPostId === post.id && (
                          <div className="space-y-2 border-t border-brand-border pt-3">
                            {postComments.length === 0 ? (
                              <p className="text-[11px] text-brand-grey">No comments yet.</p>
                            ) : (
                              <ul className="space-y-1.5 text-xs">
                                {postComments.map((c) => (
                                  <li key={c.id} className="bg-brand-surface p-2">
                                    <span className="font-bold">
                                      @{c.author?.handle ?? 'member'}:{' '}
                                    </span>
                                    <span className="text-brand-charcoal">{c.body}</span>
                                  </li>
                                ))}
                              </ul>
                            )}
                            {user && (
                              <div className="flex gap-1.5">
                                <input
                                  type="text"
                                  value={commentDraft}
                                  onChange={(e) => setCommentDraft(e.target.value)}
                                  placeholder="Write a comment..."
                                  className="min-w-0 flex-1 rounded-xs border border-brand-border px-2.5 py-1.5 text-xs focus:border-brand-black focus:outline-none"
                                />
                                <Button
                                  size="sm"
                                  onClick={() => void handleAddComment(post.id)}
                                  aria-label="Send comment"
                                >
                                  <Send className="h-3 w-3" aria-hidden="true" />
                                </Button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </article>
                  </SpotlightCard>
                );
              })}
            </div>
          )}
        </section>

        {/* Collaboration Callout */}
        <section className="grid grid-cols-1 items-center gap-6 border border-brand-black bg-brand-offwhite p-8 lg:grid-cols-[1.4fr_auto]">
          <div className="space-y-2">
            <p className="font-display text-xs font-extrabold tracking-[0.16em] uppercase text-brand-black">
              Open Collaborations · Capsule Series
            </p>
            <h2 className="font-display text-2xl font-black uppercase text-brand-black">
              Co-Design Limited Editions With NINE7EVEN®
            </h2>
            <p className="max-w-2xl text-sm text-brand-muted">
              Each collaboration agreement defines a bespoke creator royalty rate, product
              attribution on every product page, and live transparent royalty statements.
            </p>
          </div>
          <Link to="/collective/creator">
            <Button variant="primary">Apply or Submit Work</Button>
          </Link>
        </section>
      </div>
    </div>
  );
}
