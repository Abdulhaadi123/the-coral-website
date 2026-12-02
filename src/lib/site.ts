/** Canonical public origin, used for the sitemap and robots.txt. Override with NEXT_PUBLIC_SITE_URL. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.thecoralroom.co').replace(/\/+$/, '');

/** The business name, as it appears in structured data (author and publisher of every article). */
export const SITE_NAME = 'The Coral Room';

/** The logo search engines may show next to an article. A site path, made absolute where it is used. */
export const SITE_LOGO_PATH = '/images/logo.png';

/**
 * The timezone the business (and its content team) works in. Dates printed on the public
 * site are formatted in it — the server itself runs in UTC, which would otherwise show a post
 * scheduled for 12:30 AM on the 20th as "Oct 19".
 */
export const SITE_TIME_ZONE = 'Asia/Karachi';
