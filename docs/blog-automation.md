# Blog automation (Claude connector)

Claude writes a blog post and sends it to the website. The website decides what happens to it,
and publishes it on time by itself.

## Controls: Admin > Blog Posts > Automation

| Control | Behaviour |
|---|---|
| Claude automation | Master switch, **off by default**. Off: the connector cannot read or write. Posts it had scheduled are paused. Switching on restores those whose time is still ahead; late ones stay paused. |
| Approval required | **On by default.** Anything Claude asks to publish or schedule waits for a person. A change to an approved post goes back to review. |
| Daily limit | Posts Claude may create or change in 24 hours (default 60). |
| Default cover image | Given to an incoming post that arrives without its own cover. With none set, the website's built-in cover is used, so a missing cover never holds a post up. |

## Pictures from Claude

Claude can make and send pictures without needing a public link. Whatever it sends, the website
keeps its **own** WebP copy on S3 (re-encoded under 550 KB, at most 1920 px wide); only that copy
is ever stored or shown.

**Cover image** (optional): send it one of three ways. `coverImageUrl` is a direct https link to a
JPEG, PNG, WebP, AVIF or GIF file that opens without signing in. `coverImageBase64` is the picture
file itself as base64 (or a `data:image/...;base64,...` address), for when Claude made or holds the
file but has no link; keep it under about 4 MB. `coverImageSvg` is SVG markup that Claude draws
itself (banners, illustrations, charts; this is the practical way for Claude to make an image of its
own). Send only one of them. Any size is accepted: a small picture is used with a warning, a large
one is shrunk.

**Pictures inside the article**: `<img src="https://..." alt="...">` (a link, or a `data:` address
holding the picture) or an inline `<svg viewBox="..." aria-label="...">...</svg>`. Each is stored and
the article is rewritten to point at the website's own copy, with its size recorded and
`loading="lazy"`. Up to 12 per article. Alt text is requested: a picture without it is saved with a
warning. A person editing the post in the admin keeps these pictures (the editor has an Insert Image
button); a picture from anywhere else is removed on save.

**No cover sent**: the post gets the default cover from Admin > Blog Posts > Automation, otherwise
the built-in one (`public/images/journal-default-cover.webp`, copied to S3 the first time it is
needed and remembered). A missing cover never holds a post up, and approving an older post that has
no cover applies the default instead of refusing. A person can change any cover afterwards.

**If a picture cannot be used**, nothing is saved and Claude is told which one and why, so it can fix
it and resend. SVG text is drawn with the fonts installed on the server, so Claude is told to use
`font-family="Arial, Helvetica, sans-serif"`; check one drawn cover after deploying.

Because the server fetches an address chosen by someone else, `src/lib/automation/coverImage.ts`
allows only https on port 443 to public addresses (checked inside the connection's own DNS
lookup, and again on every redirect), with size, time and pixel limits. SVG is vetted before it is
drawn (`src/lib/automation/imageSource.ts`): no links or fonts from elsewhere, no scripts, no
entity definitions. The decoder is only handed JPEG, PNG, WebP, AVIF, GIF or vetted SVG. Keep those
checks. They protect the server and are the part that was deliberately **not** relaxed.

## Structured data (schema) on every post

Every blog page carries JSON-LD, in two parts (`src/lib/blogSchema.ts`):

- **Automatic BlogPosting**: built from the post itself each time the page is rendered (headline,
  description, cover, published and modified dates, author and publisher, section, keyword, word
  count). Its publisher is The Coral Room as a `ProfessionalService` with its address and founding
  year, the "provider" block of the SEO brief, so those details are on every post without anyone
  pasting them (change them once in `BUSINESS` in `src/lib/site.ts`). Nobody writes or updates
  it: edit the post, change its cover or reschedule it and it follows. It exists for every post, old and new, with no migration. If a post's own schema
  already contains an article type (BlogPosting, Article, NewsArticle, TechArticle), the automatic
  one steps aside so the article is never described twice.
- **Custom schema** saved with the post: a Service, a FAQPage, a BreadcrumbList and so on.

**Adding it in the admin**: on the new-post and edit-post screens, the **Structured Data / Schema
Markup** section sits below the article and the SEO fields. Paste the JSON-LD (the `<script
type="application/ld+json">` tags may be left on; text copied from Word or Google Docs is repaired:
curly quotes, non-breaking spaces, trailing commas), press **Validate JSON** to check it, and on the
edit screen **Save Schema Markup** saves just the schema and refreshes the public page at once. On
the new-post screen it is saved together with the post.

**Adding it from Claude**: `create_blog_post` and `update_blog_post` take `schema` (an object, a list,
or the JSON text including the `<script>` blocks). Claude is told to send it with every article that
comes with schema and a FAQPage whenever the article has a FAQ section, and never to send a
BlogPosting. The result says what the page will carry (`structuredData`). The review screen shows the
same, with the saved markup one click away, so a reviewer sees what will go live.

**Kept up to date automatically**: saving, publishing, scheduling or approving a post refreshes its
page (schema included), the journal list and the sitemap (`lastmod`), and tells Google Search
Console about the sitemap when that is configured. The connector cannot change a live post, so for
a post that is already live the custom schema is added by a person in the admin section.

Anyone with Blog access can review posts and import files. Only a Super Admin can change the
controls, connect an app or disconnect it.

## Rules that always hold

- No delete tool. The connector cannot change a live post or a post written by a person.
- A post a person took offline is locked against the connector.
- Pending, rejected and paused posts have no schedule, so nothing can publish them. Only
  "Approve" releases them; the publish button and bulk actions do not.
- A passed publish time is never used automatically. The reviewer picks a new one.
- Approval applies to the exact version the reviewer saw.
- All article HTML (admin, import, connector) is sanitised on the server. A picture survives only if
  it is one of the website's own images; anything else is stored by the website first or removed.

## Connecting Claude

Connector address: `https://www.thecoralroom.co/api/mcp` (also shown on the Automation screen;
it must be typed exactly like that, with `www`).

Claude opens the site's own sign-in. A Super Admin signs in and presses **Allow**. No password
or API key is typed into Claude. The connection stops working if it is disconnected, or if that
admin is disabled or is no longer a Super Admin.

Technical: MCP over Streamable HTTP (protocol 2026-07-28, plus the `initialize` based
2025-03-26 / 2025-06-18 / 2025-11-25). OAuth 2.1 with PKCE (S256), dynamic client registration
limited to Claude's callback addresses and loopback, 1 hour access tokens, rotating refresh
tokens, only token hashes stored.

Tools: `get_publishing_context`, `list_blog_posts`, `get_blog_post`, `create_blog_post`,
`update_blog_post`.

## Importing a file

JSON list, up to 100 posts. It is checked first; nothing from a file is published without
approval. The format is shown on the Automation screen. `publishAt` needs a time zone, for
example `2026-12-05T10:00:00+05:00`.

## Deploying

**The database must be updated before the new code runs.** New code on the old database breaks
the journal and the blog admin. This also applies to running the project locally against the
production database.

1. Preview the SQL. This changes nothing:
   `npx prisma migrate diff --from-schema-datasource prisma/schema.prisma --to-schema-datamodel prisma/schema.prisma --script`
2. It must only create tables, columns and indexes. Stop if you see `DROP`.
3. `npx prisma db push` (stop if it asks to accept data loss).
4. Check that `postcss.config.js` is the clean file of a few lines, then build and restart:
   `npm run build && pm2 restart coralroom --update-env`

No new npm packages are needed.

**The picture and schema update** (covers by base64/SVG, pictures in articles, automatic
BlogPosting, the Schema Markup section) needs **no database change** and no new packages. It ships
one new file, `public/images/journal-default-cover.webp`, which must be deployed with the code.
The connector now accepts requests up to 8 MB (nginx already allows 12 MB). Claude keeps a copy of
the connector's tool list, so after deploying, refresh or reconnect the connector in Claude once to
see the new image and schema options.

After deploying, both of these must return JSON that mentions `/api/mcp` and `/oauth/authorize`
respectively. If they return 404, nginx is not passing `/.well-known/` to the app.

```
curl https://www.thecoralroom.co/.well-known/oauth-protected-resource
curl https://www.thecoralroom.co/.well-known/oauth-authorization-server
```

Settings used: `NEXT_PUBLIC_SITE_URL` (the connector's public address; defaults to
`https://www.thecoralroom.co`). `AUTOMATION_PUBLIC_URL` overrides it if ever needed.
Claude's requests come from Anthropic's published range `160.79.104.0/21` over HTTPS 443.

## Where the code is

| Area | Files |
|---|---|
| Rules and services | `src/lib/automation/` |
| Connector | `src/app/api/mcp/route.ts` |
| Sign-in | `src/app/api/oauth/`, `src/app/oauth/authorize/page.tsx`, rewrites in `next.config.js` |
| Admin screens | `src/app/admin/blog/`, `src/components/admin/` |
| Article safety and SEO | `src/lib/blogHtml.ts`, `src/lib/jsonLd.ts`, `src/lib/blogRules.ts` |
| Automatic BlogPosting and page schema | `src/lib/blogSchema.ts`, `src/app/journal/[slug]/page.tsx` |
| Schema Markup section | `src/components/admin/SchemaMarkupSection.tsx` |
| Pictures (cover, in-article, built-in cover) | `src/lib/automation/coverImage.ts`, `imageSource.ts`, `articleImages.ts`, `defaultCover.ts`, `src/lib/siteImage.ts` |
| Tables in the editor | `src/components/admin/editorTable.ts` |

## Tests

`npm test` runs the unit tests in `tests/` (Node's built-in runner through `tsx`; no extra packages,
no database or network needed). They cover the schema, the article cleaner, the picture rules, the
SVG vetting and the address checks that protect the server.
