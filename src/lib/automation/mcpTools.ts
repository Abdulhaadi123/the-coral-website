/*
 * The tools Claude sees. Their descriptions are the instructions Claude works from, so they say
 * exactly what the website will do. There is deliberately no delete tool.
 */
import prisma from '@/lib/db';
import { SITE_TIME_ZONE } from '@/lib/site';
import { FIELD_LIMITS, SEO_RECOMMENDED } from '@/lib/blogRules';
import { ARTICLE_TAG_LIST } from '@/lib/blogHtml';
import { createFromClaude, getPostForClaude, listPostsForClaude, updateFromClaude, type ClaudeActor } from './posts';
import { getAutomationSettings } from './settings';
import { claudeWritesInLastDay } from './log';
import { publicBaseUrl } from './urls';

export interface McpTool {
  name: string;
  title: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations: { title: string; readOnlyHint: boolean; destructiveHint: boolean; idempotentHint: boolean; openWorldHint: boolean };
  run: (args: Record<string, unknown>, actor: ClaudeActor) => Promise<Record<string, unknown>>;
}

const hints = (title: string, readOnly: boolean, destructive = false, idempotent = readOnly) => ({
  title,
  readOnlyHint: readOnly,
  destructiveHint: destructive,
  idempotentHint: idempotent,
  openWorldHint: false,
});

const text = (description: string, maxLength?: number) => ({ type: 'string', description, ...(maxLength ? { maxLength } : {}) });

const POST_PROPERTIES = {
  title: text('The article headline. The page shows it as its only H1.', FIELD_LIMITS.title),
  slug: text('URL part after /journal/: lowercase letters, numbers and hyphens. Made from the title if left out.', FIELD_LIMITS.slug),
  description: text('One or two sentences shown on blog cards and under the headline.', FIELD_LIMITS.description),
  contentHtml: text(
    `The article body as HTML. Allowed tags: ${ARTICLE_TAG_LIST.join(', ')}. Start with a paragraph or an h2; do not repeat the title as an h1. Do not include images, scripts, styles or classes (they are removed). Send structured data in "schema", not inside the body.`,
    FIELD_LIMITS.contentHtml
  ),
  metaTitle: text(`Title for search results (about ${SEO_RECOMMENDED.metaTitle} characters).`, FIELD_LIMITS.metaTitle),
  metaDescription: text(`Description for search results (about ${SEO_RECOMMENDED.metaDescription} characters).`, FIELD_LIMITS.metaDescription),
  focusKeyword: text('The main search phrase the article targets.', FIELD_LIMITS.focusKeyword),
  category: text('One of the blog categories from get_publishing_context.', FIELD_LIMITS.category),
  badge: text('Short label shown on the card. Defaults to the category.', FIELD_LIMITS.badge),
  subtitle: text('Optional line under the headline.', FIELD_LIMITS.subtitle),
  coverImageUrl: text(
    'Optional cover image: a direct https link to a JPEG, PNG, WebP or AVIF file that the user has the right to use. The website downloads it, converts it to WebP and keeps its own copy. The link must open for anyone without signing in; chat attachments, artifacts and editor or preview pages do not work. Best 1600x900 (16:9), at least 800 pixels wide. Leave it out if you do not have such a link. Never make one up.',
    2000
  ),
  schema: {
    description: 'Optional JSON-LD structured data: one schema.org object or a list of them, each with "@context": "https://schema.org" and "@type".',
    anyOf: [{ type: 'object' }, { type: 'array', items: { type: 'object' } }],
  },
  action: {
    type: 'string',
    enum: ['draft', 'publish', 'schedule'],
    description: 'What should happen: keep as a draft, publish now, or publish at publishAt. Ask the user if they have not said.',
  },
  publishAt: text(
    `Only with action "schedule": ISO 8601 date and time WITH time zone, e.g. 2026-12-05T10:00:00+05:00. The business works in ${SITE_TIME_ZONE} (+05:00).`
  ),
} as const;

async function publishingContext() {
  const [settings, categories, used] = await Promise.all([
    getAutomationSettings(),
    prisma.category.findMany({ where: { type: 'blog' }, orderBy: [{ order: 'asc' }, { name: 'asc' }], select: { name: true } }),
    claudeWritesInLastDay(),
  ]);
  const now = new Date();
  return {
    website: publicBaseUrl(),
    blogUrlPattern: `${publicBaseUrl()}/journal/{slug}`,
    automationEnabled: settings.enabled,
    approvalRequired: settings.requireApproval,
    whatHappensToNewPosts: !settings.enabled
      ? 'Automation is switched off: nothing can be created or changed.'
      : settings.requireApproval
        ? 'Posts you ask to publish or schedule wait for a person to approve them. Nothing goes live without approval.'
        : settings.defaultCover
          ? 'Posts are published or scheduled directly, without approval.'
          : 'Approval is off: posts with a cover image are published or scheduled directly; a post without one waits until a person adds it.',
    coverImages: `You may send a cover as coverImageUrl (a direct https image link). If you send none, ${
      settings.defaultCover
        ? 'the post gets the default cover image, which a person can change.'
        : 'a person adds the cover image on the website.'
    }`,
    dailyLimit: { limit: settings.dailyLimit, usedInLast24Hours: used },
    now: now.toISOString(),
    nowInBusinessTimeZone: new Intl.DateTimeFormat('en-GB', {
      timeZone: SITE_TIME_ZONE,
      dateStyle: 'full',
      timeStyle: 'short',
    }).format(now),
    businessTimeZone: `${SITE_TIME_ZONE} (+05:00)`,
    blogCategories: categories.map((c) => c.name),
  };
}

export const MCP_TOOLS: McpTool[] = [
  {
    name: 'get_publishing_context',
    title: 'Get publishing context',
    description:
      'Call this first. Says whether automation is on, whether posts need approval, the current time, the blog categories and the limits.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: hints('Get publishing context', true),
    run: () => publishingContext(),
  },
  {
    name: 'list_blog_posts',
    title: 'List blog posts',
    description:
      'Lists blog posts (title, slug, focus keyword, status and date). Check it before writing, so a topic or keyword is not repeated. Posts you created also show a reviewer\'s note if there is one.',
    inputSchema: {
      type: 'object',
      properties: {
        status: { type: 'string', enum: ['all', 'live', 'scheduled', 'pending', 'rejected', 'paused', 'draft'] },
        search: text('Matches the title, slug or focus keyword.'),
        limit: { type: 'integer', minimum: 1, maximum: 100, description: 'Default 50.' },
        offset: { type: 'integer', minimum: 0 },
      },
      additionalProperties: false,
    },
    annotations: hints('List blog posts', true),
    run: (args) => listPostsForClaude(args),
  },
  {
    name: 'get_blog_post',
    title: 'Get a blog post',
    description: 'Returns one post by id or slug. Full content is returned for posts you created and for live posts.',
    inputSchema: {
      type: 'object',
      properties: { id: text('Post id.'), slug: text('Post slug.') },
      additionalProperties: false,
    },
    annotations: hints('Get a blog post', true),
    run: async (args) => {
      const post = (await getPostForClaude(args)) as Record<string, unknown>;
      const body = post.contentHtml;
      // Tool results have a size ceiling; a very long article is shortened and says so.
      if (typeof body === 'string' && body.length > 100_000) {
        return { ...post, contentHtml: body.slice(0, 100_000), contentTruncated: true };
      }
      return post;
    },
  },
  {
    name: 'create_blog_post',
    title: 'Create a blog post',
    description:
      'Sends a new article to the website. Depending on the website settings it is saved as a draft, waits for approval, is scheduled, or is published. ALWAYS read "status" and "message" in the result and tell the user exactly what happened; never say a post is published or scheduled unless status says "live" or "scheduled". If a call fails or times out, check list_blog_posts before trying again.',
    inputSchema: {
      type: 'object',
      properties: POST_PROPERTIES,
      required: ['title', 'description', 'contentHtml', 'action'],
    },
    annotations: hints('Create a blog post', false),
    run: (args, actor) => createFromClaude(args, actor) as unknown as Promise<Record<string, unknown>>,
  },
  {
    name: 'update_blog_post',
    title: 'Update your blog post',
    description:
      'Changes a post that was created through this connector and is not live yet (for example after a reviewer rejected it). Send the id and only the values to change. With approval on, any change sends the post back for approval. Live posts and posts written by people cannot be changed.',
    inputSchema: {
      type: 'object',
      properties: { id: text('Id of the post to change.'), ...POST_PROPERTIES },
      required: ['id'],
    },
    annotations: hints('Update your blog post', false, true, true),
    run: (args, actor) => updateFromClaude(args, actor) as unknown as Promise<Record<string, unknown>>,
  },
];

export const WRITE_TOOLS = new Set(MCP_TOOLS.filter((t) => !t.annotations.readOnlyHint).map((t) => t.name));
