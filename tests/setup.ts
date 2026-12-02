/*
 * Imported first by every test file. The site's address and asset host are read once, when their
 * modules load, so they are fixed here before anything else is imported.
 */
process.env.NEXT_PUBLIC_SITE_URL = 'https://www.coral.test';
process.env.NEXT_PUBLIC_ASSET_BASE_URL = 'https://cdn.coral.test/web';
process.env.AWS_S3_BUCKET = 'coral-bucket';
