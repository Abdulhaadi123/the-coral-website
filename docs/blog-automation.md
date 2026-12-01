# Blog automation (Claude connector)

Claude writes a blog post and sends it to the website. The website decides what happens to it,
and publishes it on time by itself.

## Controls: Admin > Blog Posts > Automation

| Control | Behaviour |
|---|---|
| Claude automation | Master switch, **off by default**. Off: the connector cannot read or write. Posts it had scheduled are paused. Switching on restores those whose time is still ahead; late ones stay paused. |
| Approval required | **On by default.** Anything Claude asks to publish or schedule waits for a person. A change to an approved post goes back to review. |
| Daily limit | Posts Claude may create or change in 24 hours (default 60). |
| Default cover image | Given to an incoming post that arrives without its own cover. With no default, such a post waits until a person adds one. |

## Cover images from Claude

Optional. `create_blog_post` and `update_blog_post` accept `coverImageUrl`, a direct https link
to a JPEG, PNG, WebP or AVIF file (800 px wide or more, 1600x900 is best). The website downloads
it, re-encodes it as WebP under 550 KB and stores its own copy on S3. A link is needed: a file
attached to a chat cannot be sent. If the cover cannot be used, nothing is saved and Claude is
told why. With approval on, a new cover on an approved post sends it back to review.

Because the server fetches an address chosen by someone else, `src/lib/automation/coverImage.ts`
allows only https on port 443 to public addresses (checked inside the connection's own DNS
lookup, and again on every redirect), with size, time and pixel limits. Keep those checks.

Anyone with Blog access can review posts and import files. Only a Super Admin can change the
controls, connect an app or disconnect it.

## Rules that always hold

- No delete tool. The connector cannot change a live post or a post written by a person.
- A post a person took offline is locked against the connector.
- Pending, rejected and paused posts have no schedule, so nothing can publish them. Only
  "Approve" releases them; the publish button and bulk actions do not.
- A passed publish time is never used automatically. The reviewer picks a new one.
- Approval applies to the exact version the reviewer saw.
- All article HTML (admin, import, connector) is sanitised on the server.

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
| Tables in the editor | `src/components/admin/editorTable.ts` |
