import { getSupabaseClient } from '@/lib/supabase';
import type {
  CommunityComment,
  CommunityPost,
  CommunityPostCategory,
  CommunityProfile,
  CommunityReport,
  CommunitySocialLinks,
  CreatorAgreement,
  CreatorApplication,
  CreatorRoyalty,
  DesignSubmission,
  DesignSubmissionStatus,
  RoyaltyPayment,
} from '@/types';

interface DbCommunityProfile {
  user_id: string;
  handle: string;
  display_name: string;
  avatar_url: string | null;
  bio: string | null;
  portfolio_url: string | null;
  social_links: unknown;
  role: 'customer' | 'creator';
  is_featured: boolean;
  is_suspended: boolean;
  created_at: string;
  updated_at?: string;
}

interface DbCommunityPost {
  id: string;
  user_id: string;
  title: string;
  caption: string | null;
  image_url: string | null;
  category: CommunityPostCategory;
  status: 'published' | 'hidden';
  is_featured: boolean;
  created_at: string;
}

interface DbCommunityComment {
  id: string;
  post_id: string;
  user_id: string;
  body: string;
  status: 'published' | 'hidden';
  created_at: string;
}

interface DbCreatorApplication {
  id: string;
  user_id: string;
  specialty: string;
  portfolio_url: string | null;
  pitch: string;
  sample_work_urls: unknown;
  status: 'pending' | 'approved' | 'rejected';
  admin_notes: string | null;
  created_at: string;
}

interface DbDesignSubmission {
  id: string;
  creator_user_id: string;
  title: string;
  concept_notes: string | null;
  category: string;
  mockup_urls: unknown;
  status: DesignSubmissionStatus;
  admin_feedback: string | null;
  assigned_product_id: string | null;
  created_at: string;
  updated_at?: string;
}

interface DbCreatorAgreement {
  id: string;
  creator_user_id: string;
  design_submission_id: string | null;
  product_id: string;
  royalty_rate_percent: number;
  effective_from: string;
  is_active: boolean;
  notes: string | null;
  created_at: string;
}

interface DbRoyaltyPayment {
  id: string;
  creator_user_id: string;
  agreement_id: string | null;
  amount_inr: number;
  payment_date: string;
  payment_method: string;
  reference_number: string | null;
  notes: string | null;
  created_at: string;
}

interface DbCreatorRoyalty {
  id: string;
  agreement_id: string;
  creator_user_id: string;
  design_submission_id: string | null;
  product_id: string | null;
  order_id: string | null;
  units_sold: number;
  eligible_sales_inr: number;
  royalty_rate_percent: number;
  royalty_amount_inr: number;
  status: 'accrued' | 'void' | 'paid';
  created_at: string;
}

function parseSocialLinks(raw: unknown): CommunitySocialLinks {
  if (!raw || typeof raw !== 'object') return {};
  const rec = raw as Record<string, unknown>;
  return {
    instagram: typeof rec.instagram === 'string' ? rec.instagram : undefined,
    behance: typeof rec.behance === 'string' ? rec.behance : undefined,
    website: typeof rec.website === 'string' ? rec.website : undefined,
  };
}

function parseStringArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((x): x is string => typeof x === 'string' && x.trim().length > 0);
}

function mapProfile(row: DbCommunityProfile): CommunityProfile {
  return {
    userId: row.user_id,
    handle: row.handle,
    displayName: row.display_name,
    avatarUrl: row.avatar_url ?? '',
    bio: row.bio ?? '',
    portfolioUrl: row.portfolio_url ?? '',
    socialLinks: parseSocialLinks(row.social_links),
    role: row.role === 'creator' ? 'creator' : 'customer',
    isFeatured: Boolean(row.is_featured),
    isSuspended: Boolean(row.is_suspended),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapDesignSubmission(row: DbDesignSubmission): DesignSubmission {
  return {
    id: row.id,
    creatorUserId: row.creator_user_id,
    title: row.title,
    conceptNotes: row.concept_notes ?? '',
    category: row.category,
    mockupUrls: parseStringArray(row.mockup_urls),
    status: row.status,
    adminFeedback: row.admin_feedback ?? '',
    assignedProductId: row.assigned_product_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapAgreement(row: DbCreatorAgreement): CreatorAgreement {
  return {
    id: row.id,
    creatorUserId: row.creator_user_id,
    designSubmissionId: row.design_submission_id,
    productId: row.product_id,
    royaltyRatePercent: Number(row.royalty_rate_percent),
    effectiveFrom: row.effective_from,
    isActive: Boolean(row.is_active),
    notes: row.notes ?? '',
    createdAt: row.created_at,
  };
}

function makeHandleSeed(nameOrEmail: string): string {
  const base = nameOrEmail
    .split('@')[0]
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '')
    .slice(0, 18);
  const cleanBase = base.length >= 3 ? base : 'member';
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${cleanBase}-${suffix}`;
}

/**
 * Ensures an authenticated user (email or Google OAuth) has a community_profiles record.
 * Gracefully returns null if migrations_master_v2.sql has not been applied yet.
 */
export async function ensureCommunityProfileForUser(params: {
  userId: string;
  email: string;
  fullName?: string;
  avatarUrl?: string;
}): Promise<CommunityProfile | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  const { data: existing, error: fetchErr } = await supabase
    .from('community_profiles')
    .select('*')
    .eq('user_id', params.userId)
    .maybeSingle();

  if (fetchErr) {
    return null;
  }

  if (existing) {
    return mapProfile(existing as DbCommunityProfile);
  }

  const displayName = params.fullName?.trim() || params.email.split('@')[0] || 'NINE7EVEN Member';

  const { data: inserted, error: insertErr } = await supabase
    .from('community_profiles')
    .insert({
      user_id: params.userId,
      handle: makeHandleSeed(displayName || params.email),
      display_name: displayName.length >= 2 ? displayName : 'NINE7EVEN Member',
      avatar_url: params.avatarUrl ?? '',
    })
    .select('*')
    .maybeSingle();

  if (insertErr || !inserted) {
    return null;
  }

  return mapProfile(inserted as DbCommunityProfile);
}

export async function updateMyCommunityProfile(input: {
  handle: string;
  displayName: string;
  avatarUrl: string;
  bio: string;
  portfolioUrl: string;
  socialLinks: CommunitySocialLinks;
}): Promise<CommunityProfile> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');

  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) throw new Error('Please sign in first.');

  const cleanHandle = input.handle
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '');
  if (!/^[a-z0-9_-]{3,30}$/.test(cleanHandle)) {
    throw new Error('Handle must be 3–30 lowercase letters, numbers, - or _.');
  }
  if (input.displayName.trim().length < 2) {
    throw new Error('Display name must be at least 2 characters.');
  }

  const { data, error } = await supabase
    .from('community_profiles')
    .upsert(
      {
        user_id: userData.user.id,
        handle: cleanHandle,
        display_name: input.displayName.trim(),
        avatar_url: input.avatarUrl.trim(),
        bio: input.bio.trim(),
        portfolio_url: input.portfolioUrl.trim(),
        social_links: input.socialLinks,
      },
      { onConflict: 'user_id' }
    )
    .select('*')
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new Error('That handle is already taken. Please pick another.');
    }
    throw new Error(error.message);
  }

  return mapProfile(data as DbCommunityProfile);
}

export async function uploadCommunityMedia(file: File, folder = 'posts'): Promise<string> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');

  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) throw new Error('Please sign in to upload media.');

  const ext = file.name.split('.').pop()?.toLowerCase() || 'png';
  const cleanFolder = folder.replace(/[^a-z0-9-_]/gi, '') || 'posts';
  const filePath = `${userData.user.id}/${cleanFolder}-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 7)}.${ext}`;

  const { error } = await supabase.storage.from('community-media').upload(filePath, file, {
    cacheControl: '3600',
    upsert: false,
  });

  if (error) throw new Error(error.message);

  const { data } = supabase.storage.from('community-media').getPublicUrl(filePath);
  return data.publicUrl;
}

export interface CollectiveSnapshot {
  migrationPending: boolean;
  profiles: CommunityProfile[];
  featuredCreators: CommunityProfile[];
  posts: CommunityPost[];
  approvedDesigns: DesignSubmission[];
  followingCreatorIds: string[];
}

export async function fetchCollectiveSnapshot(): Promise<CollectiveSnapshot> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      migrationPending: false,
      profiles: [],
      featuredCreators: [],
      posts: [],
      approvedDesigns: [],
      followingCreatorIds: [],
    };
  }

  const { data: userData } = await supabase.auth.getUser();
  const currentUserId = userData.user?.id ?? null;

  const [profilesRes, postsRes, likesRes, commentsRes, designsRes, savesRes, followsRes] =
    await Promise.all([
      supabase
        .from('community_profiles')
        .select('*')
        .eq('is_suspended', false)
        .order('is_featured', { ascending: false })
        .order('created_at', { ascending: false }),
      supabase
        .from('community_posts')
        .select('*')
        .eq('status', 'published')
        .order('is_featured', { ascending: false })
        .order('created_at', { ascending: false }),
      supabase.from('community_likes').select('post_id, user_id'),
      supabase.from('community_comments').select('id, post_id').eq('status', 'published'),
      supabase
        .from('design_submissions')
        .select('*')
        .eq('status', 'approved')
        .order('created_at', { ascending: false }),
      currentUserId
        ? supabase
            .from('community_saves')
            .select('target_type, target_id')
            .eq('user_id', currentUserId)
        : Promise.resolve({ data: [], error: null }),
      currentUserId
        ? supabase
            .from('community_follows')
            .select('creator_user_id')
            .eq('follower_user_id', currentUserId)
        : Promise.resolve({ data: [], error: null }),
    ]);

  if (profilesRes.error || postsRes.error) {
    return {
      migrationPending: true,
      profiles: [],
      featuredCreators: [],
      posts: [],
      approvedDesigns: [],
      followingCreatorIds: [],
    };
  }

  const profiles = ((profilesRes.data ?? []) as DbCommunityProfile[]).map(mapProfile);
  const profileMap = new Map(profiles.map((p) => [p.userId, p]));

  const likeRows = (likesRes.data ?? []) as Array<{ post_id: string; user_id: string }>;
  const commentRows = (commentsRes.data ?? []) as Array<{ id: string; post_id: string }>;
  const saveRows = (savesRes.data ?? []) as Array<{ target_type: string; target_id: string }>;
  const savedPostIds = new Set(
    saveRows.filter((s) => s.target_type === 'post').map((s) => s.target_id)
  );

  const posts: CommunityPost[] = ((postsRes.data ?? []) as DbCommunityPost[]).map((row) => {
    const postLikes = likeRows.filter((l) => l.post_id === row.id);
    const postCommentsCount = commentRows.filter((c) => c.post_id === row.id).length;
    return {
      id: row.id,
      userId: row.user_id,
      title: row.title,
      caption: row.caption ?? '',
      imageUrl: row.image_url ?? '',
      category: row.category,
      status: row.status,
      isFeatured: Boolean(row.is_featured),
      createdAt: row.created_at,
      author: profileMap.get(row.user_id),
      likesCount: postLikes.length,
      commentsCount: postCommentsCount,
      likedByMe: Boolean(currentUserId && postLikes.some((l) => l.user_id === currentUserId)),
      savedByMe: savedPostIds.has(row.id),
    };
  });

  const approvedDesigns = ((designsRes.data ?? []) as DbDesignSubmission[]).map((d) => ({
    ...mapDesignSubmission(d),
    creator: profileMap.get(d.creator_user_id),
  }));

  const featuredCreators = profiles.filter((p) => p.role === 'creator' || p.isFeatured);
  const followingCreatorIds = ((followsRes.data ?? []) as Array<{ creator_user_id: string }>).map(
    (f) => f.creator_user_id
  );

  return {
    migrationPending: false,
    profiles,
    featuredCreators,
    posts,
    approvedDesigns,
    followingCreatorIds,
  };
}

export async function createCommunityPost(input: {
  title: string;
  caption: string;
  imageUrl: string;
  category: CommunityPostCategory;
}): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');

  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) throw new Error('Please sign in first.');

  const { error } = await supabase.from('community_posts').insert({
    user_id: userData.user.id,
    title: input.title.trim(),
    caption: input.caption.trim(),
    image_url: input.imageUrl.trim(),
    category: input.category,
    status: 'published',
    is_featured: false,
  });

  if (error) throw new Error(error.message);
}

export async function togglePostLike(postId: string, currentlyLiked: boolean): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) throw new Error('Please sign in to like posts.');

  if (currentlyLiked) {
    const { error } = await supabase
      .from('community_likes')
      .delete()
      .eq('post_id', postId)
      .eq('user_id', userData.user.id);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase.from('community_likes').insert({
      post_id: postId,
      user_id: userData.user.id,
    });
    if (error) throw new Error(error.message);
  }
}

export async function toggleCommunitySave(
  targetType: 'post' | 'design',
  targetId: string,
  currentlySaved: boolean
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) throw new Error('Please sign in to save items.');

  if (currentlySaved) {
    const { error } = await supabase
      .from('community_saves')
      .delete()
      .eq('user_id', userData.user.id)
      .eq('target_type', targetType)
      .eq('target_id', targetId);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase.from('community_saves').insert({
      user_id: userData.user.id,
      target_type: targetType,
      target_id: targetId,
    });
    if (error) throw new Error(error.message);
  }
}

export async function toggleCreatorFollow(
  creatorUserId: string,
  currentlyFollowing: boolean
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) throw new Error('Please sign in to follow creators.');

  if (currentlyFollowing) {
    const { error } = await supabase
      .from('community_follows')
      .delete()
      .eq('follower_user_id', userData.user.id)
      .eq('creator_user_id', creatorUserId);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase.from('community_follows').insert({
      follower_user_id: userData.user.id,
      creator_user_id: creatorUserId,
    });
    if (error) throw new Error(error.message);
  }
}

export async function fetchPostComments(postId: string): Promise<CommunityComment[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];

  const [commentsRes, profilesRes] = await Promise.all([
    supabase
      .from('community_comments')
      .select('*')
      .eq('post_id', postId)
      .eq('status', 'published')
      .order('created_at', { ascending: true }),
    supabase.from('community_profiles').select('*'),
  ]);

  if (commentsRes.error) return [];
  const profileMap = new Map(
    ((profilesRes.data ?? []) as DbCommunityProfile[]).map((p) => [p.user_id, mapProfile(p)])
  );

  return ((commentsRes.data ?? []) as DbCommunityComment[]).map((row) => ({
    id: row.id,
    postId: row.post_id,
    userId: row.user_id,
    body: row.body,
    status: row.status,
    createdAt: row.created_at,
    author: profileMap.get(row.user_id),
  }));
}

export async function addPostComment(postId: string, body: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) throw new Error('Please sign in to comment.');

  const clean = body.trim();
  if (clean.length < 2) throw new Error('Comment must be at least 2 characters.');

  const { error } = await supabase.from('community_comments').insert({
    post_id: postId,
    user_id: userData.user.id,
    body: clean,
    status: 'published',
  });
  if (error) throw new Error(error.message);
}

export async function submitCommunityReport(input: {
  targetType: 'post' | 'comment' | 'profile' | 'design';
  targetId: string;
  reason: string;
}): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) throw new Error('Please sign in to report content.');

  const { error } = await supabase.from('community_reports').insert({
    reporter_user_id: userData.user.id,
    target_type: input.targetType,
    target_id: input.targetId,
    reason: input.reason.trim(),
    status: 'open',
  });
  if (error) throw new Error(error.message);
}

export async function applyAsCreator(input: {
  specialty: string;
  portfolioUrl: string;
  pitch: string;
  sampleWorkUrls: string[];
}): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) throw new Error('Please sign in first.');

  const { error } = await supabase.from('creator_applications').insert({
    user_id: userData.user.id,
    specialty: input.specialty.trim(),
    portfolio_url: input.portfolioUrl.trim(),
    pitch: input.pitch.trim(),
    sample_work_urls: input.sampleWorkUrls,
    status: 'pending',
  });
  if (error) throw new Error(error.message);
}

export async function submitDesign(input: {
  title: string;
  conceptNotes: string;
  category: string;
  mockupUrls: string[];
}): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) throw new Error('Please sign in first.');

  const { error } = await supabase.from('design_submissions').insert({
    creator_user_id: userData.user.id,
    title: input.title.trim(),
    concept_notes: input.conceptNotes.trim(),
    category: input.category.trim(),
    mockup_urls: input.mockupUrls,
    status: 'pending',
  });
  if (error) throw new Error(error.message);
}

export interface CreatorPortalData {
  applications: CreatorApplication[];
  submissions: DesignSubmission[];
  agreements: CreatorAgreement[];
  royalties: CreatorRoyalty[];
  payments: RoyaltyPayment[];
}

export async function fetchMyCreatorPortalData(): Promise<CreatorPortalData> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { applications: [], submissions: [], agreements: [], royalties: [], payments: [] };
  }

  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) {
    return { applications: [], submissions: [], agreements: [], royalties: [], payments: [] };
  }

  const uid = userData.user.id;
  const [appsRes, subsRes, agRes, royRes, payRes] = await Promise.all([
    supabase
      .from('creator_applications')
      .select('*')
      .eq('user_id', uid)
      .order('created_at', { ascending: false }),
    supabase
      .from('design_submissions')
      .select('*')
      .eq('creator_user_id', uid)
      .order('created_at', { ascending: false }),
    supabase
      .from('creator_agreements')
      .select('*')
      .eq('creator_user_id', uid)
      .order('created_at', { ascending: false }),
    supabase
      .from('creator_royalties')
      .select('*')
      .eq('creator_user_id', uid)
      .order('created_at', { ascending: false }),
    supabase
      .from('royalty_payments')
      .select('*')
      .eq('creator_user_id', uid)
      .order('payment_date', { ascending: false }),
  ]);

  return {
    applications: ((appsRes.data ?? []) as DbCreatorApplication[]).map((a) => ({
      id: a.id,
      userId: a.user_id,
      specialty: a.specialty,
      portfolioUrl: a.portfolio_url ?? '',
      pitch: a.pitch,
      sampleWorkUrls: parseStringArray(a.sample_work_urls),
      status: a.status,
      adminNotes: a.admin_notes ?? '',
      createdAt: a.created_at,
    })),
    submissions: ((subsRes.data ?? []) as DbDesignSubmission[]).map(mapDesignSubmission),
    agreements: ((agRes.data ?? []) as DbCreatorAgreement[]).map(mapAgreement),
    royalties: ((royRes.data ?? []) as DbCreatorRoyalty[]).map((r) => ({
      id: r.id,
      agreementId: r.agreement_id,
      creatorUserId: r.creator_user_id,
      designSubmissionId: r.design_submission_id,
      productId: r.product_id,
      orderId: r.order_id,
      unitsSold: Number(r.units_sold) || 0,
      eligibleSalesInr: Number(r.eligible_sales_inr) || 0,
      royaltyRatePercent: Number(r.royalty_rate_percent) || 0,
      royaltyAmountInr: Number(r.royalty_amount_inr) || 0,
      status: r.status,
      createdAt: r.created_at,
    })),
    payments: ((payRes.data ?? []) as DbRoyaltyPayment[]).map((p) => ({
      id: p.id,
      creatorUserId: p.creator_user_id,
      agreementId: p.agreement_id,
      amountInr: Number(p.amount_inr) || 0,
      paymentDate: p.payment_date,
      paymentMethod: p.payment_method,
      referenceNumber: p.reference_number ?? '',
      notes: p.notes ?? '',
      createdAt: p.created_at,
    })),
  };
}

/**
 * Resolves verified creator attribution for a single product on ProductDetailPage.
 */
export async function fetchDesignerCreditForProduct(
  productId: string
): Promise<{ designTitle: string; creator: CommunityProfile } | null> {
  const supabase = getSupabaseClient();
  if (!supabase || !/^[0-9a-f-]{36}$/i.test(productId)) return null;

  const { data: design, error } = await supabase
    .from('design_submissions')
    .select('title, creator_user_id')
    .eq('assigned_product_id', productId)
    .eq('status', 'approved')
    .limit(1)
    .maybeSingle();

  if (error || !design) return null;

  const { data: profile } = await supabase
    .from('community_profiles')
    .select('*')
    .eq('user_id', (design as { creator_user_id: string }).creator_user_id)
    .eq('is_suspended', false)
    .maybeSingle();

  if (!profile) return null;
  return {
    designTitle: (design as { title: string }).title,
    creator: mapProfile(profile as DbCommunityProfile),
  };
}

export async function fetchCreatorPublicPage(handle: string): Promise<{
  profile: CommunityProfile | null;
  posts: CommunityPost[];
  designs: DesignSubmission[];
  followersCount: number;
}> {
  const supabase = getSupabaseClient();
  if (!supabase) return { profile: null, posts: [], designs: [], followersCount: 0 };

  const { data: profRow, error } = await supabase
    .from('community_profiles')
    .select('*')
    .eq('handle', handle.trim().toLowerCase())
    .eq('is_suspended', false)
    .maybeSingle();

  if (error || !profRow) return { profile: null, posts: [], designs: [], followersCount: 0 };
  const profile = mapProfile(profRow as DbCommunityProfile);

  const [postsRes, designsRes, followsRes] = await Promise.all([
    supabase
      .from('community_posts')
      .select('*')
      .eq('user_id', profile.userId)
      .eq('status', 'published')
      .order('created_at', { ascending: false }),
    supabase
      .from('design_submissions')
      .select('*')
      .eq('creator_user_id', profile.userId)
      .eq('status', 'approved')
      .order('created_at', { ascending: false }),
    supabase.from('community_follows').select('id').eq('creator_user_id', profile.userId),
  ]);

  return {
    profile,
    posts: ((postsRes.data ?? []) as DbCommunityPost[]).map((r) => ({
      id: r.id,
      userId: r.user_id,
      title: r.title,
      caption: r.caption ?? '',
      imageUrl: r.image_url ?? '',
      category: r.category,
      status: r.status,
      isFeatured: r.is_featured,
      createdAt: r.created_at,
      author: profile,
    })),
    designs: ((designsRes.data ?? []) as DbDesignSubmission[]).map(mapDesignSubmission),
    followersCount: (followsRes.data ?? []).length,
  };
}

/* ============================================================================
 * Admin Community Moderation & Royalty Configuration Services
 * ============================================================================ */

export interface AdminCommunitySnapshot {
  migrationPending: boolean;
  profiles: CommunityProfile[];
  applications: CreatorApplication[];
  submissions: DesignSubmission[];
  agreements: CreatorAgreement[];
  posts: CommunityPost[];
  reports: CommunityReport[];
}

export async function fetchAdminCommunitySnapshot(): Promise<AdminCommunitySnapshot> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');

  const [profRes, appRes, subRes, agRes, postRes, repRes] = await Promise.all([
    supabase.from('community_profiles').select('*').order('created_at', { ascending: false }),
    supabase.from('creator_applications').select('*').order('created_at', { ascending: false }),
    supabase.from('design_submissions').select('*').order('created_at', { ascending: false }),
    supabase.from('creator_agreements').select('*').order('created_at', { ascending: false }),
    supabase.from('community_posts').select('*').order('created_at', { ascending: false }),
    supabase.from('community_reports').select('*').order('created_at', { ascending: false }),
  ]);

  if (profRes.error) {
    return {
      migrationPending: true,
      profiles: [],
      applications: [],
      submissions: [],
      agreements: [],
      posts: [],
      reports: [],
    };
  }

  const profiles = ((profRes.data ?? []) as DbCommunityProfile[]).map(mapProfile);
  const profileMap = new Map(profiles.map((p) => [p.userId, p]));

  return {
    migrationPending: false,
    profiles,
    applications: ((appRes.data ?? []) as DbCreatorApplication[]).map((a) => ({
      id: a.id,
      userId: a.user_id,
      specialty: a.specialty,
      portfolioUrl: a.portfolio_url ?? '',
      pitch: a.pitch,
      sampleWorkUrls: parseStringArray(a.sample_work_urls),
      status: a.status,
      adminNotes: a.admin_notes ?? '',
      createdAt: a.created_at,
      applicant: profileMap.get(a.user_id),
    })),
    submissions: ((subRes.data ?? []) as DbDesignSubmission[]).map((s) => ({
      ...mapDesignSubmission(s),
      creator: profileMap.get(s.creator_user_id),
    })),
    agreements: ((agRes.data ?? []) as DbCreatorAgreement[]).map(mapAgreement),
    posts: ((postRes.data ?? []) as DbCommunityPost[]).map((p) => ({
      id: p.id,
      userId: p.user_id,
      title: p.title,
      caption: p.caption ?? '',
      imageUrl: p.image_url ?? '',
      category: p.category,
      status: p.status,
      isFeatured: p.is_featured,
      createdAt: p.created_at,
      author: profileMap.get(p.user_id),
    })),
    reports: (
      (repRes.data ?? []) as Array<{
        id: string;
        reporter_user_id: string;
        target_type: 'post' | 'comment' | 'profile' | 'design';
        target_id: string;
        reason: string;
        status: 'open' | 'reviewed' | 'dismissed';
        admin_notes: string | null;
        created_at: string;
      }>
    ).map((r) => ({
      id: r.id,
      reporterUserId: r.reporter_user_id,
      targetType: r.target_type,
      targetId: r.target_id,
      reason: r.reason,
      status: r.status,
      adminNotes: r.admin_notes ?? '',
      createdAt: r.created_at,
    })),
  };
}

export async function adminReviewCreatorApplication(
  applicationId: string,
  userId: string,
  status: 'approved' | 'rejected',
  adminNotes: string
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');

  const { error: appErr } = await supabase
    .from('creator_applications')
    .update({ status, admin_notes: adminNotes.trim(), reviewed_at: new Date().toISOString() })
    .eq('id', applicationId);
  if (appErr) throw new Error(appErr.message);

  if (status === 'approved') {
    const { error: profErr } = await supabase
      .from('community_profiles')
      .update({ role: 'creator' })
      .eq('user_id', userId);
    if (profErr) throw new Error(profErr.message);
  }
}

export async function adminReviewDesignSubmission(
  submissionId: string,
  updates: {
    status: DesignSubmissionStatus;
    adminFeedback: string;
    assignedProductId: string | null;
  }
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');

  const { error } = await supabase
    .from('design_submissions')
    .update({
      status: updates.status,
      admin_feedback: updates.adminFeedback.trim(),
      assigned_product_id: updates.assignedProductId || null,
    })
    .eq('id', submissionId);
  if (error) throw new Error(error.message);
}

export async function adminSaveCreatorAgreement(input: {
  id?: string;
  creatorUserId: string;
  designSubmissionId: string | null;
  productId: string;
  royaltyRatePercent: number;
  isActive: boolean;
  notes: string;
}): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');

  const payload = {
    creator_user_id: input.creatorUserId,
    design_submission_id: input.designSubmissionId || null,
    product_id: input.productId,
    royalty_rate_percent: Math.min(100, Math.max(0, input.royaltyRatePercent)),
    is_active: input.isActive,
    notes: input.notes.trim(),
  };

  if (input.id) {
    const { error } = await supabase.from('creator_agreements').update(payload).eq('id', input.id);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase.from('creator_agreements').insert(payload);
    if (error) throw new Error(error.message);
  }
}

export async function adminUpdateProfileFlags(
  userId: string,
  flags: { role?: 'customer' | 'creator'; isFeatured?: boolean; isSuspended?: boolean }
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');

  const payload: Record<string, unknown> = {};
  if (flags.role !== undefined) payload.role = flags.role;
  if (flags.isFeatured !== undefined) payload.is_featured = flags.isFeatured;
  if (flags.isSuspended !== undefined) payload.is_suspended = flags.isSuspended;

  const { error } = await supabase.from('community_profiles').update(payload).eq('user_id', userId);
  if (error) throw new Error(error.message);
}

export async function adminModeratePost(
  postId: string,
  updates: { status?: 'published' | 'hidden'; isFeatured?: boolean }
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');

  const payload: Record<string, unknown> = {};
  if (updates.status !== undefined) payload.status = updates.status;
  if (updates.isFeatured !== undefined) payload.is_featured = updates.isFeatured;

  const { error } = await supabase.from('community_posts').update(payload).eq('id', postId);
  if (error) throw new Error(error.message);
}

export async function adminResolveReport(
  reportId: string,
  status: 'reviewed' | 'dismissed',
  adminNotes: string
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');

  const { error } = await supabase
    .from('community_reports')
    .update({ status, admin_notes: adminNotes.trim() })
    .eq('id', reportId);
  if (error) throw new Error(error.message);
}
