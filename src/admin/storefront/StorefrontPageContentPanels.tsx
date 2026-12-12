import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { ImageUploadField } from '@/components/common/ImageUploadField';
import { uploadStorefrontAsset } from '@/services/storefrontContentService';
import type {
  BrandStoryMilestone,
  CommunityStoryEntry,
  FaqItem,
  StorefrontSettings,
} from '@/types';

interface PanelProps {
  settings: StorefrontSettings;
  setSettings: React.Dispatch<React.SetStateAction<StorefrontSettings>>;
  uploadingField: string | null;
  onUploadUrl: (
    fieldKey: string,
    folder: string,
    file: File,
    applyUrl: (url: string) => void
  ) => Promise<void>;
}

const INPUT_CLS =
  'w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none';
const LABEL_CLS = 'font-display mb-1 block text-xs font-bold uppercase';

export function BrandStoryCmsPanel({ settings, setSettings }: PanelProps) {
  const story = settings.brandStoryContent ?? {};
  const milestones: BrandStoryMilestone[] = story.milestones ?? [];

  const patchStory = (patch: Partial<NonNullable<StorefrontSettings['brandStoryContent']>>) => {
    setSettings((prev) => ({
      ...prev,
      brandStoryContent: {
        ...prev.brandStoryContent,
        ...patch,
      },
    }));
  };

  const addMilestone = () => {
    patchStory({
      milestones: [
        ...milestones,
        {
          id: `ch-${Date.now()}`,
          chapter: `0${milestones.length + 1} / Chapter`,
          title: 'New Brand Chapter',
          summary: '',
          isPlaceholder: false,
        },
      ],
    });
  };

  const updateMilestone = <K extends keyof BrandStoryMilestone>(
    index: number,
    key: K,
    value: BrandStoryMilestone[K]
  ) => {
    patchStory({
      milestones: milestones.map((m, idx) => (idx === index ? { ...m, [key]: value } : m)),
    });
  };

  const removeMilestone = (index: number) => {
    patchStory({
      milestones: milestones.filter((_, idx) => idx !== index),
    });
  };

  return (
    <section className="space-y-6 border border-brand-border bg-brand-white p-6">
      <div className="border-b border-brand-border pb-3">
        <h2 className="font-display text-sm font-extrabold uppercase">
          Brand Story Editorial Page (/about &amp; /brand-story)
        </h2>
        <p className="text-xs text-brand-muted">
          Customize every chapter, quote, origin note, and photograph without editing code. Leave
          any field blank to fall back to default studio copy.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className={LABEL_CLS}>Hero Eyebrow</label>
          <input
            type="text"
            value={story.heroEyebrow ?? ''}
            onChange={(e) => patchStory({ heroEyebrow: e.target.value })}
            placeholder="OUR PHILOSOPHY / ARCHITECTURAL ATELIER"
            className={INPUT_CLS}
          />
        </div>
        <div>
          <label className={LABEL_CLS}>Hero Title</label>
          <input
            type="text"
            value={story.heroTitle ?? ''}
            onChange={(e) => patchStory({ heroTitle: e.target.value })}
            placeholder="Less Noise. More Presence."
            className={INPUT_CLS}
          />
        </div>
        <div className="sm:col-span-2">
          <label className={LABEL_CLS}>Hero Subtitle</label>
          <textarea
            rows={2}
            value={story.heroSubtitle ?? ''}
            onChange={(e) => patchStory({ heroSubtitle: e.target.value })}
            placeholder="Constructed around quiet confidence, heavy combed cotton, and silhouettes built to last."
            className={INPUT_CLS}
          />
        </div>
        <div className="sm:col-span-2">
          <ImageUploadField
            label="Brand Story Hero Image"
            value={story.heroImage ?? ''}
            onChange={(url) => patchStory({ heroImage: url })}
            onUpload={(file) => uploadStorefrontAsset(file, 'brand-story')}
            placeholder="/images/featured-essentials.png"
            aspectClass="aspect-video"
            helperText="Uploads directly to storefront-assets/brand-story."
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 border-t border-brand-border pt-4 sm:grid-cols-2">
        <div>
          <label className={LABEL_CLS}>Philosophy Statement Heading</label>
          <input
            type="text"
            value={story.statementTitle ?? ''}
            onChange={(e) => patchStory({ statementTitle: e.target.value })}
            placeholder="Built to outlast the noise cycle."
            className={INPUT_CLS}
          />
        </div>
        <div>
          <label className={LABEL_CLS}>Editorial Pull Quote</label>
          <input
            type="text"
            value={story.statementQuote ?? ''}
            onChange={(e) => patchStory({ statementQuote: e.target.value })}
            placeholder="True confidence never shouts."
            className={INPUT_CLS}
          />
        </div>
        <div>
          <label className={LABEL_CLS}>Name Meaning Heading</label>
          <input
            type="text"
            value={story.meaningHeading ?? ''}
            onChange={(e) => patchStory({ meaningHeading: e.target.value })}
            placeholder="The Architecture Behind NINE7EVEN"
            className={INPUT_CLS}
          />
        </div>
        <div>
          <label className={LABEL_CLS}>Origin Heading</label>
          <input
            type="text"
            value={story.originHeading ?? ''}
            onChange={(e) => patchStory({ originHeading: e.target.value })}
            placeholder="Where The Studio Began"
            className={INPUT_CLS}
          />
        </div>
        <div>
          <label className={LABEL_CLS}>Name Meaning Body</label>
          <textarea
            rows={3}
            value={story.meaningBody ?? ''}
            onChange={(e) => patchStory({ meaningBody: e.target.value })}
            className={INPUT_CLS}
          />
        </div>
        <div>
          <label className={LABEL_CLS}>Origin Story Body</label>
          <textarea
            rows={3}
            value={story.originBody ?? ''}
            onChange={(e) => patchStory({ originBody: e.target.value })}
            className={INPUT_CLS}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 border-t border-brand-border pt-4 sm:grid-cols-2">
        <div>
          <label className={LABEL_CLS}>Craft &amp; Materiality Heading</label>
          <input
            type="text"
            value={story.craftHeading ?? ''}
            onChange={(e) => patchStory({ craftHeading: e.target.value })}
            placeholder="Heavyweight Combed Cotton & Architecture"
            className={INPUT_CLS}
          />
        </div>
        <div className="sm:col-span-2">
          <ImageUploadField
            label="Craft Image"
            value={story.craftImage ?? ''}
            onChange={(url) => patchStory({ craftImage: url })}
            onUpload={(file) => uploadStorefrontAsset(file, 'brand-story')}
            placeholder="/images/ig-4.png"
            aspectClass="aspect-4/3"
          />
        </div>
        <div className="sm:col-span-2">
          <label className={LABEL_CLS}>Craft &amp; Materiality Narrative</label>
          <textarea
            rows={3}
            value={story.craftBody ?? ''}
            onChange={(e) => patchStory({ craftBody: e.target.value })}
            className={INPUT_CLS}
          />
        </div>
      </div>

      {/* Chapters / Milestones */}
      <div className="space-y-3 border-t border-brand-border pt-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-display text-xs font-extrabold uppercase">
              Interactive Brand Chapters ({milestones.length})
            </h3>
            <p className="text-[11px] text-brand-muted">
              Leave empty to show built-in chapters; add chapters here to customize the timeline.
            </p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={addMilestone}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add Chapter</span>
          </Button>
        </div>
        {milestones.map((item, idx) => (
          <div key={item.id} className="space-y-2 border border-brand-border bg-brand-offwhite p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-[11px] font-bold uppercase">
                Chapter #{idx + 1}
              </span>
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-1.5 text-[11px] font-medium text-brand-muted">
                  <input
                    type="checkbox"
                    checked={Boolean(item.isPlaceholder)}
                    onChange={(e) => updateMilestone(idx, 'isPlaceholder', e.target.checked)}
                    className="accent-brand-black"
                  />
                  Mark as Draft Placeholder
                </label>
                <button
                  type="button"
                  onClick={() => removeMilestone(idx)}
                  className="cursor-pointer text-brand-muted hover:text-brand-black"
                  aria-label="Remove chapter"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                type="text"
                value={item.chapter}
                onChange={(e) => updateMilestone(idx, 'chapter', e.target.value)}
                placeholder="01 / Origin"
                className="rounded-xs border border-brand-border bg-brand-white px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                value={item.title}
                onChange={(e) => updateMilestone(idx, 'title', e.target.value)}
                placeholder="Chapter title"
                className="rounded-xs border border-brand-border bg-brand-white px-2.5 py-1.5 text-xs"
              />
            </div>
            <textarea
              rows={2}
              value={item.summary}
              onChange={(e) => updateMilestone(idx, 'summary', e.target.value)}
              placeholder="Chapter narrative..."
              className="w-full rounded-xs border border-brand-border bg-brand-white px-2.5 py-1.5 text-xs"
            />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 border-t border-brand-border pt-4 sm:grid-cols-2">
        <div>
          <label className={LABEL_CLS}>Closing Manifesto Title</label>
          <input
            type="text"
            value={story.closingTitle ?? ''}
            onChange={(e) => patchStory({ closingTitle: e.target.value })}
            placeholder="Quietly Different. Permanently Built."
            className={INPUT_CLS}
          />
        </div>
        <div>
          <label className={LABEL_CLS}>Closing Manifesto Copy</label>
          <input
            type="text"
            value={story.closingBody ?? ''}
            onChange={(e) => patchStory({ closingBody: e.target.value })}
            className={INPUT_CLS}
          />
        </div>
      </div>
    </section>
  );
}

export function CommunityCmsPanel({ settings, setSettings }: PanelProps) {
  const cms = settings.communityContent ?? {};
  const initiatives = cms.initiatives ?? [];
  const stories: CommunityStoryEntry[] = cms.stories ?? [];

  const patchCommunity = (patch: Partial<NonNullable<StorefrontSettings['communityContent']>>) => {
    setSettings((prev) => ({
      ...prev,
      communityContent: {
        ...prev.communityContent,
        ...patch,
      },
    }));
  };

  const addInitiative = () => {
    patchCommunity({
      initiatives: [
        ...initiatives,
        {
          id: `init-${Date.now()}`,
          title: 'New Community Program',
          timing: 'Seasonal',
          description: '',
          isPlaceholder: false,
        },
      ],
    });
  };

  const addStory = () => {
    patchCommunity({
      stories: [
        ...stories,
        {
          id: `story-${Date.now()}`,
          title: 'New Cultural Dispatch',
          tag: 'Studio Note',
          excerpt: '',
          imageUrl: '',
          isPlaceholder: false,
        },
      ],
    });
  };

  return (
    <section className="space-y-6 border border-brand-border bg-brand-white p-6">
      <div className="border-b border-brand-border pb-3">
        <h2 className="font-display text-sm font-extrabold uppercase">
          Community Page Content (/community)
        </h2>
        <p className="text-xs text-brand-muted">
          Manage cultural dispatches, initiatives, lookbook links, and social handles separately
          from Design Showcases.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className={LABEL_CLS}>Community Hero Eyebrow</label>
          <input
            type="text"
            value={cms.heroEyebrow ?? ''}
            onChange={(e) => patchCommunity({ heroEyebrow: e.target.value })}
            placeholder="NINE7EVEN COMMUNITY"
            className={INPUT_CLS}
          />
        </div>
        <div>
          <label className={LABEL_CLS}>Community Hero Title</label>
          <input
            type="text"
            value={cms.heroTitle ?? ''}
            onChange={(e) => patchCommunity({ heroTitle: e.target.value })}
            placeholder="A Shared Uniform For Quiet Culture."
            className={INPUT_CLS}
          />
        </div>
        <div className="sm:col-span-2">
          <label className={LABEL_CLS}>Community Hero Subtitle</label>
          <textarea
            rows={2}
            value={cms.heroSubtitle ?? ''}
            onChange={(e) => patchCommunity({ heroSubtitle: e.target.value })}
            className={INPUT_CLS}
          />
        </div>
        <div className="sm:col-span-2">
          <ImageUploadField
            label="Community Hero Image"
            value={cms.heroImage ?? ''}
            onChange={(url) => patchCommunity({ heroImage: url })}
            onUpload={(file) => uploadStorefrontAsset(file, 'community')}
            placeholder="/images/featured-essentials.png"
            aspectClass="aspect-video"
          />
        </div>
        <div>
          <label className={LABEL_CLS}>Culture Statement Heading</label>
          <input
            type="text"
            value={cms.cultureHeading ?? ''}
            onChange={(e) => patchCommunity({ cultureHeading: e.target.value })}
            className={INPUT_CLS}
          />
        </div>
        <div>
          <label className={LABEL_CLS}>Instagram URL</label>
          <input
            type="url"
            value={cms.instagramUrl ?? ''}
            onChange={(e) => patchCommunity({ instagramUrl: e.target.value })}
            placeholder="https://instagram.com/..."
            className={INPUT_CLS}
          />
        </div>
        <div className="sm:col-span-2">
          <label className={LABEL_CLS}>Culture Statement Body</label>
          <textarea
            rows={2}
            value={cms.cultureBody ?? ''}
            onChange={(e) => patchCommunity({ cultureBody: e.target.value })}
            className={INPUT_CLS}
          />
        </div>
      </div>

      {/* Initiatives */}
      <div className="space-y-3 border-t border-brand-border pt-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-xs font-extrabold uppercase">
            Community Initiatives &amp; Events ({initiatives.length})
          </h3>
          <Button type="button" variant="outline" size="sm" onClick={addInitiative}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add Initiative</span>
          </Button>
        </div>
        {initiatives.map((item, idx) => (
          <div key={item.id} className="space-y-2 border border-brand-border bg-brand-offwhite p-4">
            <div className="flex items-center justify-between">
              <span className="font-display text-[11px] font-bold uppercase">
                Initiative #{idx + 1}
              </span>
              <button
                type="button"
                onClick={() =>
                  patchCommunity({ initiatives: initiatives.filter((_, i) => i !== idx) })
                }
                className="cursor-pointer text-brand-muted hover:text-brand-black"
                aria-label="Remove initiative"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                type="text"
                value={item.title}
                onChange={(e) =>
                  patchCommunity({
                    initiatives: initiatives.map((it, i) =>
                      i === idx ? { ...it, title: e.target.value } : it
                    ),
                  })
                }
                placeholder="Initiative title"
                className="rounded-xs border border-brand-border bg-brand-white px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                value={item.timing}
                onChange={(e) =>
                  patchCommunity({
                    initiatives: initiatives.map((it, i) =>
                      i === idx ? { ...it, timing: e.target.value } : it
                    ),
                  })
                }
                placeholder="Timing / Cadence"
                className="rounded-xs border border-brand-border bg-brand-white px-2.5 py-1.5 text-xs"
              />
            </div>
            <textarea
              rows={2}
              value={item.description}
              onChange={(e) =>
                patchCommunity({
                  initiatives: initiatives.map((it, i) =>
                    i === idx ? { ...it, description: e.target.value } : it
                  ),
                })
              }
              placeholder="Initiative description..."
              className="w-full rounded-xs border border-brand-border bg-brand-white px-2.5 py-1.5 text-xs"
            />
          </div>
        ))}
      </div>

      {/* Cultural Stories */}
      <div className="space-y-3 border-t border-brand-border pt-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-xs font-extrabold uppercase">
            Curated Community Stories ({stories.length})
          </h3>
          <Button type="button" variant="outline" size="sm" onClick={addStory}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add Story</span>
          </Button>
        </div>
        {stories.map((st, idx) => (
          <div key={st.id} className="space-y-2 border border-brand-border bg-brand-offwhite p-4">
            <div className="flex items-center justify-between">
              <span className="font-display text-[11px] font-bold uppercase">Story #{idx + 1}</span>
              <button
                type="button"
                onClick={() => patchCommunity({ stories: stories.filter((_, i) => i !== idx) })}
                className="cursor-pointer text-brand-muted hover:text-brand-black"
                aria-label="Remove story"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <input
                type="text"
                value={st.title}
                onChange={(e) =>
                  patchCommunity({
                    stories: stories.map((it, i) =>
                      i === idx ? { ...it, title: e.target.value } : it
                    ),
                  })
                }
                placeholder="Story title"
                className="rounded-xs border border-brand-border bg-brand-white px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                value={st.tag}
                onChange={(e) =>
                  patchCommunity({
                    stories: stories.map((it, i) =>
                      i === idx ? { ...it, tag: e.target.value } : it
                    ),
                  })
                }
                placeholder="Tag (Culture / Listening)"
                className="rounded-xs border border-brand-border bg-brand-white px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                value={st.imageUrl ?? ''}
                onChange={(e) =>
                  patchCommunity({
                    stories: stories.map((it, i) =>
                      i === idx ? { ...it, imageUrl: e.target.value } : it
                    ),
                  })
                }
                placeholder="Image URL (optional)"
                className="rounded-xs border border-brand-border bg-brand-white px-2.5 py-1.5 text-xs"
              />
            </div>
            <textarea
              rows={2}
              value={st.excerpt}
              onChange={(e) =>
                patchCommunity({
                  stories: stories.map((it, i) =>
                    i === idx ? { ...it, excerpt: e.target.value } : it
                  ),
                })
              }
              placeholder="Story excerpt..."
              className="w-full rounded-xs border border-brand-border bg-brand-white px-2.5 py-1.5 text-xs"
            />
          </div>
        ))}
      </div>
    </section>
  );
}

export function FaqCmsPanel({
  settings,
  setSettings,
}: Pick<PanelProps, 'settings' | 'setSettings'>) {
  const items: FaqItem[] = settings.faqItems ?? [];

  const addFaq = () => {
    setSettings((prev) => ({
      ...prev,
      faqItems: [
        ...(prev.faqItems ?? []),
        {
          id: `faq-${Date.now()}`,
          category: 'Orders & Shipping',
          question: '',
          answer: '',
        },
      ],
    }));
  };

  const updateFaq = <K extends keyof FaqItem>(index: number, key: K, value: FaqItem[K]) => {
    setSettings((prev) => ({
      ...prev,
      faqItems: (prev.faqItems ?? []).map((item, idx) =>
        idx === index ? { ...item, [key]: value } : item
      ),
    }));
  };

  const removeFaq = (index: number) => {
    setSettings((prev) => ({
      ...prev,
      faqItems: (prev.faqItems ?? []).filter((_, idx) => idx !== index),
    }));
  };

  return (
    <section className="space-y-4 border border-brand-border bg-brand-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-brand-border pb-3">
        <div>
          <h2 className="font-display text-sm font-extrabold uppercase">
            Frequently Asked Questions (/faq) ({items.length})
          </h2>
          <p className="text-xs text-brand-muted">
            Add or edit customer care Q&amp;As rendered on the public FAQ page. Leave empty to use
            default policies.
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={addFaq}>
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Add Question</span>
        </Button>
      </div>

      {items.length === 0 ? (
        <p className="text-xs text-brand-muted">
          No custom FAQ items configured yet. Click &ldquo;Add Question&rdquo; above to author your
          custom list.
        </p>
      ) : (
        <div className="space-y-3">
          {items.map((faq, idx) => (
            <div
              key={faq.id}
              className="space-y-2 border border-brand-border bg-brand-offwhite p-4"
            >
              <div className="flex items-center justify-between">
                <span className="font-display text-[11px] font-bold uppercase">FAQ #{idx + 1}</span>
                <button
                  type="button"
                  onClick={() => removeFaq(idx)}
                  aria-label={`Remove FAQ ${idx + 1}`}
                  className="cursor-pointer text-brand-muted hover:text-brand-black"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <input
                  type="text"
                  value={faq.category}
                  onChange={(e) => updateFaq(idx, 'category', e.target.value)}
                  placeholder="Category (e.g. Sizing)"
                  className="rounded-xs border border-brand-border bg-brand-white px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  value={faq.question}
                  onChange={(e) => updateFaq(idx, 'question', e.target.value)}
                  placeholder="Question *"
                  className="sm:col-span-2 rounded-xs border border-brand-border bg-brand-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <textarea
                rows={2}
                value={faq.answer}
                onChange={(e) => updateFaq(idx, 'answer', e.target.value)}
                placeholder="Answer *"
                className="w-full rounded-xs border border-brand-border bg-brand-white px-2.5 py-1.5 text-xs"
              />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
