import { OFFICES } from '@/lib/business';
import { getPageSeo } from '@/lib/seo';
import { SITE_NAME, SITE_URL } from '@/lib/site';
import { getSitemapEntries } from '@/lib/sitemap';

/*
 * /llms.txt (llmstxt.org): a short Markdown map of the site for AI search engines.
 * Built from the same list as sitemap.xml, so a new journal post appears here by itself.
 */
export const dynamic = 'force-dynamic';

/** One line of text, safe inside a Markdown list item or link label. */
const oneLine = (text: string) => text.replace(/\s+/g, ' ').replace(/[[\]]/g, '').trim();

export async function GET() {
  const entries = await getSitemapEntries();
  const home = await getPageSeo('/');

  const pages = await Promise.all(
    entries
      .filter((entry) => entry.kind === 'page')
      .map(async (entry) => {
        const path = entry.url.slice(SITE_URL.length) || '/';
        const { description } = await getPageSeo(path);
        return `- [${oneLine(entry.label)}](${entry.url}): ${oneLine(description)}`;
      })
  );
  const posts = entries
    .filter((entry) => entry.kind === 'post')
    .map((entry) => `- [${oneLine(entry.label)}](${entry.url})`);
  const offices = OFFICES.map((office) => `- ${office.label}: ${office.address}, phone ${office.phone}`);

  const body = [
    `# ${SITE_NAME}`,
    '',
    `> ${oneLine(home.description)}`,
    '',
    '## Pages',
    '',
    ...pages,
    '',
    ...(posts.length ? ['## Journal', '', ...posts, ''] : []),
    '## Offices',
    '',
    ...offices,
    '',
  ].join('\n');

  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
