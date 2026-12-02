import './setup';
import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {
  ImageError,
  MAX_SOURCE_BYTES,
  checkImageLink,
  downloadImage,
  guardedLookup,
  importCoverImage,
  importImage,
  isPublicAddress,
  looksLikeRaster,
  prepareImage,
  type CoverDeps,
  type Reply,
  type Requester,
} from '@/lib/automation/coverImage';
import { STANDARD_IMAGE_MAX_BYTES } from '@/lib/uploadRules';

const refused = async (promise: Promise<unknown>, message: RegExp) =>
  assert.rejects(promise, (err: unknown) => err instanceof ImageError && message.test(err.message), String(message));
const refusedSync = (fn: () => unknown, message: RegExp) =>
  assert.throws(fn, (err: unknown) => err instanceof ImageError && message.test(err.message), String(message));

const solid = (width: number, height: number, background = '#336699') => sharp({ create: { width, height, channels: 3, background } });
const SVG = `<svg viewBox="0 0 1600 900"><defs><linearGradient id="g"><stop offset="0" stop-color="#78B249"/><stop offset="1" stop-color="#21A0A3"/></linearGradient></defs><rect width="1600" height="900" fill="url(#g)"/><text x="80" y="450" font-family="Arial, Helvetica, sans-serif" font-size="96" fill="#fff">SEO &amp; Q&A &mdash; Lahore</text></svg>`;

/* ── Which addresses may be contacted (these protections stay) ───────────────── */

test('only public addresses may be contacted', () => {
  for (const ok of ['8.8.8.8', '93.184.216.34', '172.32.0.1', '2606:4700:4700::1111']) assert.equal(isPublicAddress(ok), true, ok);
  for (const bad of [
    '127.0.0.1', '10.1.2.3', '172.16.0.1', '172.31.255.255', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '224.0.0.1', '255.255.255.255',
    '::1', 'fd00::1', 'fe80::1', '::ffff:10.0.0.1', '::ffff:127.0.0.1', '2001:db8::1', '2002:7f00:0001::', 'not-an-ip', '',
  ]) {
    assert.equal(isPublicAddress(bad), false, bad);
  }
});

test('a link must be https on the normal port, to a public website, without credentials', () => {
  assert.equal(checkImageLink('https://images.example.com/a.png?x=1').hostname, 'images.example.com');
  assert.equal(checkImageLink('https://images.example.com:443/a.png').port, '');
  assert.equal(checkImageLink('https://[2606:4700:4700::1111]/a.png').protocol, 'https:');
  const cases: [string, RegExp][] = [
    ['http://images.example.com/a.png', /https/],
    ['ftp://images.example.com/a.png', /https/],
    ['file:///etc/passwd', /https/],
    ['https://user:pass@images.example.com/a.png', /user name or password/],
    ['https://images.example.com:8443/a.png', /special port/],
    ['https://localhost/a.png', /not a public website/],
    ['https://intranet/a.png', /not a public website/],
    ['https://printer.local/a.png', /not a public website/],
    ['https://metadata.internal/a.png', /not a public website/],
    ['https://127.0.0.1/a.png', /not a public website/],
    ['https://169.254.169.254/latest/meta-data/', /not a public website/],
    ['https://[::1]/a.png', /not a public website/],
    ['https://10.0.0.5/a.png', /not a public website/],
    ['not a url', /not a web address/],
    [`https://example.com/${'a'.repeat(2100)}`, /too long/],
  ];
  for (const [link, message] of cases) refusedSync(() => checkImageLink(link), message);
});

test('the connection\'s own DNS lookup refuses any answer that is not public', async () => {
  const lookup = (answers: { address: string; family: number }[] | Error) =>
    guardedLookup((_host, callback) => (answers instanceof Error ? callback(answers as NodeJS.ErrnoException, []) : callback(null, answers)));
  const ask = (answers: Parameters<typeof lookup>[0], options: object = {}) =>
    new Promise<{ error: Error | null; value?: unknown }>((resolve) =>
      lookup(answers)('example.com', options, ((error: Error | null, address?: unknown) => resolve({ error, value: address })) as never)
    );

  assert.deepEqual(await ask([{ address: '93.184.216.34', family: 4 }]), { error: null, value: '93.184.216.34' });
  const all = await ask([{ address: '93.184.216.34', family: 4 }, { address: '2606:4700:4700::1111', family: 6 }], { all: true });
  assert.equal(all.error, null);
  assert.equal((all.value as unknown[]).length, 2);

  // DNS rebinding: a name that also answers with an internal address is refused as a whole
  for (const answers of [
    [{ address: '127.0.0.1', family: 4 }],
    [{ address: '93.184.216.34', family: 4 }, { address: '10.0.0.1', family: 4 }],
    [{ address: '169.254.169.254', family: 4 }],
    [{ address: '::1', family: 6 }],
    [],
  ]) {
    const result = await ask(answers);
    assert.ok(result.error instanceof ImageError, JSON.stringify(answers));
  }
  const notFound = await ask(new Error('ENOTFOUND'));
  assert.match((notFound.error as Error).message, /could not be found/);
});

/* ── Downloading ─────────────────────────────────────────────────────────── */

const reply = (over: Partial<Reply> = {}): Reply => ({ status: 200, contentType: 'image/png', body: Buffer.from('bytes'), ...over });
const answers = (...replies: Reply[]): { requester: Requester; asked: string[] } => {
  const asked: string[] = [];
  return {
    asked,
    requester: async (url) => {
      asked.push(url.toString());
      const next = replies.shift();
      assert.ok(next, 'unexpected extra request');
      return next;
    },
  };
};

test('a normal download returns the file', async () => {
  const { requester, asked } = answers(reply({ body: Buffer.from('the file') }));
  assert.equal((await downloadImage('https://images.example.com/a.png', requester)).toString(), 'the file');
  assert.deepEqual(asked, ['https://images.example.com/a.png']);
});

test('redirects are followed, and every step is checked again', async () => {
  const ok = answers(reply({ status: 302, location: '/moved.png' }), reply({ body: Buffer.from('moved') }));
  assert.equal((await downloadImage('https://images.example.com/a.png', ok.requester)).toString(), 'moved');
  assert.deepEqual(ok.asked, ['https://images.example.com/a.png', 'https://images.example.com/moved.png']);

  for (const location of ['http://images.example.com/x.png', 'https://10.0.0.5/x.png', 'https://169.254.169.254/latest/meta-data/', 'https://localhost/x.png', 'https://user:pw@images.example.com/x.png']) {
    const hop = answers(reply({ status: 301, location }));
    await refused(downloadImage('https://images.example.com/a.png', hop.requester), /https|not a public website|user name/);
    assert.equal(hop.asked.length, 1, `${location} must never be requested`);
  }

  const loop = answers(...Array.from({ length: 5 }, () => reply({ status: 302, location: 'https://images.example.com/again.png' })));
  await refused(downloadImage('https://images.example.com/a.png', loop.requester), /redirects too many times/);
});

test('errors are explained: wrong status, a web page, too large, too slow, unreachable', async () => {
  await refused(downloadImage('https://images.example.com/a.png', answers(reply({ status: 403, body: Buffer.alloc(0) })).requester), /error 403.+without signing in/);
  await refused(downloadImage('https://images.example.com/a.png', answers(reply({ contentType: 'text/html; charset=utf-8' })).requester), /web page, not an image/);
  await refused(downloadImage('https://images.example.com/a.png', answers(reply({ body: Buffer.alloc(MAX_SOURCE_BYTES + 1) })).requester), /larger than 10\.0 MB/);
  await refused(downloadImage('https://images.example.com/a.png', async () => { throw new Error('ECONNRESET'); }), /could not be downloaded/);
  const hang: Requester = (_url, signal) => new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(new Error('aborted'))));
  // The timeout's own timer does not keep Node alive (a real connection does), so hold it open here.
  const keepAlive = setTimeout(() => undefined, 5000);
  try {
    await refused(downloadImage('https://images.example.com/a.png', hang, 30), /took too long/);
  } finally {
    clearTimeout(keepAlive);
  }
});

/* ── Preparing pictures ──────────────────────────────────────────────────── */

test('whatever format arrives, what comes out is a WebP picture under the site\'s limit', async () => {
  const formats: [string, Buffer][] = [
    ['jpeg', await solid(1600, 900).jpeg().toBuffer()],
    ['png', await solid(1400, 800).png().toBuffer()],
    ['webp', await solid(1400, 800).webp().toBuffer()],
    ['gif', await solid(900, 500).gif().toBuffer()],
    ['avif', await solid(900, 500).avif().toBuffer()],
    ['svg', Buffer.from(SVG)],
  ];
  for (const [name, input] of formats) {
    const out = await prepareImage(input, 'cover');
    const meta = await sharp(out.buffer).metadata();
    assert.equal(meta.format, 'webp', name);
    assert.ok(out.buffer.length <= STANDARD_IMAGE_MAX_BYTES, `${name}: ${out.buffer.length}`);
    assert.equal(meta.width, out.width, name);
    assert.equal(meta.height, out.height, name);
  }
});

test('a large photograph is shrunk to fit, instead of being turned away', async () => {
  const photo = await sharp({ create: { width: 3600, height: 2400, channels: 3, background: '#808080', noise: { type: 'gaussian', mean: 128, sigma: 55 } } }).jpeg({ quality: 92 }).toBuffer();
  assert.ok(photo.length > 2_000_000, 'the sample really is large');
  const out = await prepareImage(photo, 'cover');
  assert.ok(out.buffer.length <= STANDARD_IMAGE_MAX_BYTES, String(out.buffer.length));
  assert.ok(out.width <= 1920);
});

test('a small cover is used with a warning (it used to be refused below 600 pixels)', async () => {
  const out = await prepareImage(await solid(300, 200).png().toBuffer(), 'cover');
  assert.equal(out.width, 300);
  assert.match(out.warnings.join(' '), /300 pixels wide and may look soft/);
  await refused(prepareImage(await solid(150, 100).png().toBuffer(), 'cover'), /only 150 pixels wide/); // a mistake (an icon), still caught
});

test('covers are flattened onto white, pictures inside articles keep their transparency', async () => {
  const see = await sharp({ create: { width: 1200, height: 700, channels: 4, background: { r: 255, g: 0, b: 0, alpha: 0.4 } } }).png().toBuffer();
  assert.equal((await sharp((await prepareImage(see, 'cover')).buffer).metadata()).hasAlpha, false);
  assert.equal((await sharp((await prepareImage(see, 'inline')).buffer).metadata()).hasAlpha, true);
});

test('a camera\'s orientation is applied, and a cover that is not 16:9 is shown whole with a note', async () => {
  const turned = await solid(1200, 600).withMetadata({ orientation: 6 }).jpeg().toBuffer();
  const out = await prepareImage(turned, 'cover');
  assert.equal(out.width, 600);
  assert.equal(out.height, 1200);
  assert.match(out.warnings.join(' '), /shown whole/);
  assert.equal((await prepareImage(await solid(1600, 900).png().toBuffer(), 'cover')).warnings.filter((w) => /shown whole/.test(w)).length, 0);
});

test('SVG is drawn near its final size so it stays sharp, and pictures are never enlarged', async () => {
  assert.equal((await prepareImage(Buffer.from(SVG), 'cover')).width, 1920);
  assert.equal((await prepareImage(Buffer.from(SVG), 'inline')).width, 1600);
  assert.equal((await prepareImage(Buffer.from('<svg viewBox="0 0 100 50"><circle cx="25" cy="25" r="20"/></svg>'), 'inline')).width, 1600);
  assert.equal((await prepareImage(await solid(700, 400).png().toBuffer(), 'inline')).width, 700); // a raster is not stretched
});

test('what is not a usable picture is refused with a reason', async () => {
  const png = await solid(800, 450).png().toBuffer();
  const cases: [Buffer, RegExp][] = [
    [Buffer.alloc(0), /Only JPEG, PNG, WebP, AVIF, GIF or SVG/],
    [Buffer.from('plain text, not a picture'), /Only JPEG, PNG, WebP, AVIF, GIF or SVG/],
    [Buffer.from('%PDF-1.7\n' + 'x'.repeat(300)), /Only JPEG, PNG, WebP, AVIF, GIF or SVG/],
    [Buffer.from('BM' + 'x'.repeat(300)), /Only JPEG, PNG, WebP, AVIF, GIF or SVG/], // a bitmap: not among the accepted formats
    [png.subarray(0, 120), /could not be processed|not an image/],
    [Buffer.from('<svg viewBox="0 0 1 1"><image href="https://evil.test/x.png"/></svg>'), /links to another file/],
    [Buffer.from('<svg width="40000" height="40000"><rect width="5" height="5"/></svg>'), /too large/],
    [Buffer.from('<svg viewBox="0 0 10 10"><rect'), /could not be read/],
  ];
  for (const [input, message] of cases) await refused(prepareImage(input, 'cover'), message);
});

test('only real picture formats are handed to the decoder', async () => {
  assert.equal(looksLikeRaster(await solid(10, 10).jpeg().toBuffer()), true);
  assert.equal(looksLikeRaster(await solid(10, 10).png().toBuffer()), true);
  assert.equal(looksLikeRaster(await solid(10, 10).webp().toBuffer()), true);
  assert.equal(looksLikeRaster(await solid(10, 10).gif().toBuffer()), true);
  assert.equal(looksLikeRaster(await solid(16, 16).avif().toBuffer()), true);
  for (const other of [Buffer.from('<svg/>'), Buffer.from('%PDF-1.4'), Buffer.from('II*\0'), Buffer.from('BM12'), Buffer.alloc(0)]) {
    assert.equal(looksLikeRaster(other), false);
  }
});

/* ── Importing: whatever was sent ends up as the website's own copy ──────────── */

function fakeDeps() {
  const uploaded: { name: string; type: string; folder: string; bytes: number }[] = [];
  const downloaded: string[] = [];
  let failUpload = false;
  const deps: CoverDeps = {
    download: async (link) => {
      downloaded.push(link);
      return solid(1600, 900).jpeg().toBuffer();
    },
    upload: async (buffer, name, type, folder = '') => {
      if (failUpload) throw new Error('S3 is down');
      uploaded.push({ name, type, folder, bytes: buffer.length });
      return { url: `https://cdn.coral.test/web/${folder}/${name}`, key: name };
    },
  };
  return { deps, uploaded, downloaded, failNextUploads: () => (failUpload = true) };
}

test('a link is downloaded; a data: address, base64 and SVG are used as sent, with no download at all', async () => {
  const { deps, uploaded, downloaded } = fakeDeps();
  const png = await solid(1400, 800).png().toBuffer();

  await importImage('https://images.example.com/a.jpg', { name: 'post-cover', role: 'cover' }, deps);
  assert.deepEqual(downloaded, ['https://images.example.com/a.jpg']);
  for (const input of [png.toString('base64'), `data:image/png;base64,${png.toString('base64')}`, SVG, `data:image/svg+xml;base64,${Buffer.from(SVG).toString('base64')}`]) {
    await importImage(input, { name: 'post-cover', role: 'cover' }, deps);
  }
  assert.equal(downloaded.length, 1, 'nothing but the link was downloaded');
  assert.equal(uploaded.length, 5);
  for (const u of uploaded) assert.deepEqual([u.name, u.type, u.folder], ['post-cover.webp', 'image/webp', 'coral-room/journal']);
});

test('a cover that is already the website\'s own is used as it is', async () => {
  const { deps, uploaded } = fakeDeps();
  const own = 'https://cdn.coral.test/web/coral-room/journal/existing-ab12.webp';
  assert.deepEqual(await importCoverImage(own, 'slug', deps), { url: own, warnings: [] });
  assert.deepEqual(await importCoverImage('/images/journal-default-cover.webp', 'slug', deps), { url: '/images/journal-default-cover.webp', warnings: [] });
  assert.equal(uploaded.length, 0);
});

test('a cover that cannot be stored says so, and nothing about the storage leaks into the message', async () => {
  const { deps, failNextUploads } = fakeDeps();
  failNextUploads();
  const original = console.error;
  console.error = () => undefined;
  try {
    await assert.rejects(importCoverImage(SVG, 'slug', deps), (err: unknown) => err instanceof ImageError && /could not store the image/.test(err.message) && !/S3/.test(err.message));
  } finally {
    console.error = original;
  }
});
