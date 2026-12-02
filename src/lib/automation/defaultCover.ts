/*
 * The cover a post gets when it arrives without one and no default cover is set in
 * Admin > Blog Posts > Automation. It is the brand gradient shipped in public/images, copied to the
 * website's own storage the first time it is needed (a local /images path would not exist on the CDN
 * unless the asset sync had been run), and the address is remembered so that happens once.
 *
 * This exists so that a missing cover never holds an automated post for a person: whoever wants
 * their own picture sets a default cover, or sends one with the post.
 */
import { readFile } from 'fs/promises';
import path from 'path';
import prisma from '@/lib/db';
import { uploadToS3 } from '@/lib/s3';

const SETTING_KEY = 'blog_automation_builtin_cover';
const FILE_NAME = 'journal-default-cover.webp';
/** Where the file is served from when there is no storage to copy it to (local development). */
export const LOCAL_COVER_PATH = `/images/${FILE_NAME}`;

let remembered: string | null = null;

export async function builtInCover(): Promise<string> {
  if (remembered) return remembered;
  try {
    const saved = await prisma.setting.findUnique({ where: { key: SETTING_KEY } });
    if (saved?.value) return (remembered = saved.value);

    const bytes = await readFile(path.join(process.cwd(), 'public', 'images', FILE_NAME));
    const stored = await uploadToS3(bytes, FILE_NAME, 'image/webp', 'coral-room/journal');
    await prisma.setting.upsert({
      where: { key: SETTING_KEY },
      create: { key: SETTING_KEY, value: stored.url },
      update: { value: stored.url },
    });
    return (remembered = stored.url);
  } catch (err) {
    // With no storage configured (a developer's machine) the local file is shown as it is.
    console.error('[automation] could not copy the built-in cover to storage; using the local file:', err);
    return LOCAL_COVER_PATH;
  }
}
