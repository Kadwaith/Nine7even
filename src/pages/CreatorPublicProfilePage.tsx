import { ExternalLink, UserCheck, UserPlus } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Badge } from '@/components/common/Badge';
import { Breadcrumb } from '@/components/common/Breadcrumb';
import { SeoHead } from '@/components/common/SeoHead';
import { SpotlightCard } from '@/components/common/SpotlightCard';
import { useCatalog } from '@/hooks/useCatalog';
import { useCustomerAuth } from '@/hooks/useCustomerAuth';
import {
  fetchCollectiveSnapshot,
  fetchCreatorPublicPage,
  toggleCreatorFollow,
} from '@/services/communityService';
import type { CommunityPost, CommunityProfile, DesignSubmission } from '@/types';

export function CreatorPublicProfilePage() {
  const { handle } = useParams<{ handle: string }>();
  const { user } = useCustomerAuth();
  const { products } = useCatalog();
  const [profile, setProfile] = useState<CommunityProfile | null>(null);
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [designs, setDesigns] = useState<DesignSubmission[]>([]);
  const [followersCount, setFollowersCount] = useState(0);
  const [isFollowing, setIsFollowing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const refreshPage = useCallback(async () => {
    if (!handle) return;
    const [pageData, snapshot] = await Promise.all([
      fetchCreatorPublicPage(handle),
      fetchCollectiveSnapshot(),
    ]);
    setProfile(pageData.profile);
    setPosts(pageData.posts);
    setDesigns(pageData.designs);
    setFollowersCount(pageData.followersCount);
    if (pageData.profile) {
      setIsFollowing(snapshot.followingCreatorIds.includes(pageData.profile.userId));
    }
  }, [handle]);

  useEffect(() => {
    if (!handle) return;
    let active = true;
    void Promise.all([fetchCreatorPublicPage(handle), fetchCollectiveSnapshot()])
      .then(([pageData, snapshot]) => {
        if (!active) return;
        setProfile(pageData.profile);
        setPosts(pageData.posts);
        setDesigns(pageData.designs);
        setFollowersCount(pageData.followersCount);
        if (pageData.profile) {
          setIsFollowing(snapshot.followingCreatorIds.includes(pageData.profile.userId));
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [handle]);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-360 px-6 py-24 text-xs tracking-[0.2em] uppercase text-brand-muted lg:px-16">
        Loading creator profile...
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="mx-auto max-w-360 space-y-4 px-6 py-20 lg:px-16">
        <h1 className="font-display text-2xl font-black uppercase">Creator Not Found</h1>
        <p className="text-sm text-brand-muted">
          No active NINE7EVEN® Collective profile matches @{handle}.
        </p>
        <Link to="/collective" className="text-xs font-bold uppercase underline">
          Return to Collective
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-360 space-y-12 px-6 pt-8 pb-20 lg:px-16">
      <SeoHead
        title={`${profile.displayName} (@${profile.handle}) — Collective`}
        description={profile.bio || `Explore designs and stories by ${profile.displayName}.`}
        canonicalPath={`/collective/creators/${profile.handle}`}
      />

      <Breadcrumb
        items={[
          { label: 'HOME', to: '/' },
          { label: 'COLLECTIVE', to: '/collective' },
          { label: `@${profile.handle.toUpperCase()}` },
        ]}
      />

      <header className="flex flex-col justify-between gap-6 border-b border-brand-border pb-8 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          {profile.avatarUrl ? (
            <img
              src={profile.avatarUrl}
              alt={profile.displayName}
              className="h-20 w-20 rounded-full border border-brand-border object-cover"
            />
          ) : (
            <div className="font-display flex h-20 w-20 items-center justify-center rounded-full bg-brand-black text-xl font-black uppercase text-brand-white">
              {profile.displayName.slice(0, 2)}
            </div>
          )}
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-black uppercase text-brand-black lg:text-3xl">
                {profile.displayName}
              </h1>
              <Badge tone={profile.role === 'creator' ? 'dark' : 'muted'}>
                {profile.role === 'creator' ? 'Verified Creator' : 'Member'}
              </Badge>
            </div>
            <p className="text-xs text-brand-muted">
              @{profile.handle} · {followersCount} followers
            </p>
            {profile.bio && (
              <p className="max-w-xl pt-1 text-sm text-brand-charcoal">{profile.bio}</p>
            )}
            {profile.portfolioUrl && (
              <a
                href={profile.portfolioUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 pt-1 text-xs font-bold uppercase underline"
              >
                <span>Portfolio</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            )}
          </div>
        </div>

        {user && user.id !== profile.userId && (
          <button
            type="button"
            onClick={() => void toggleCreatorFollow(profile.userId, isFollowing).then(refreshPage)}
            className="font-display inline-flex h-11 cursor-pointer items-center gap-2 rounded-xs border border-brand-black px-5 text-xs font-bold uppercase text-brand-black transition-colors hover:bg-brand-offwhite"
          >
            {isFollowing ? (
              <>
                <UserCheck className="h-4 w-4" aria-hidden="true" />
                <span>Following</span>
              </>
            ) : (
              <>
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                <span>Follow Creator</span>
              </>
            )}
          </button>
        )}
      </header>

      {designs.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-lg font-black uppercase text-brand-black">
            Design Showcases ({designs.length})
          </h2>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {designs.map((design) => {
              const prod = design.assignedProductId
                ? products.find((p) => p.id === design.assignedProductId)
                : undefined;
              return (
                <SpotlightCard key={design.id} className="p-4">
                  {design.mockupUrls[0] && (
                    <img
                      src={design.mockupUrls[0]}
                      alt={design.title}
                      className="mb-3 aspect-4/3 w-full rounded-xs object-cover"
                    />
                  )}
                  <h3 className="font-display text-sm font-extrabold uppercase text-brand-black">
                    {design.title}
                  </h3>
                  <p className="mt-1 text-xs text-brand-muted">{design.conceptNotes}</p>
                  {prod && (
                    <Link
                      to={`/products/${prod.slug}`}
                      className="font-display mt-3 inline-flex items-center gap-1 text-xs font-bold uppercase underline"
                    >
                      <span>View Product: {prod.name}</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  )}
                </SpotlightCard>
              );
            })}
          </div>
        </section>
      )}

      <section className="space-y-4">
        <h2 className="font-display text-lg font-black uppercase text-brand-black">
          Community Posts ({posts.length})
        </h2>
        {posts.length === 0 ? (
          <p className="text-sm text-brand-muted">No posts shared yet.</p>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {posts.map((post) => (
              <SpotlightCard key={post.id} className="p-4">
                {post.imageUrl && (
                  <img
                    src={post.imageUrl}
                    alt={post.title}
                    className="mb-3 aspect-4/3 w-full rounded-xs object-cover"
                  />
                )}
                <Badge tone="muted">{post.category}</Badge>
                <h3 className="font-display mt-2 text-sm font-extrabold uppercase text-brand-black">
                  {post.title}
                </h3>
                <p className="mt-1 text-xs text-brand-muted">{post.caption}</p>
              </SpotlightCard>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
