import fs from 'fs';
import path from 'path';
import { google } from 'googleapis';
import { prisma } from '../src/config/db.js';
import { getAuthorizedClient, updateVideoThumbnail } from '../src/services/youtubeService.js';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BACKEND_ROOT = path.resolve(__dirname, '..');

const BD_ACCOUNT_ID = 'cmxzpavdg0p14i24ckphn2ir0';
const VIDEO_PATH = path.join(BACKEND_ROOT, 'uploads', 'shorts', 'business-decode-grocery-traps-1080p.mp4');
const THUMB_PATH = path.join(BACKEND_ROOT, 'uploads', 'shorts', 'bd-grocery-traps-10min', 'thumbnail-1280x720.jpg');
const OUT_DIR = path.join(BACKEND_ROOT, 'uploads', 'shorts', 'bd-grocery-traps-10min');
const TIMELINE_PATH = path.join(OUT_DIR, 'timeline.json');
const PUBLISH_AT = '2026-12-27T14:00:00.000Z';

const TITLE = '7 Grocery Traps That Double Your Bill';
const TAGS = [
  'grocery store tricks', 'supermarket psychology', 'why groceries are so expensive',
  'grocery store layout traps', 'slotting fees supermarkets', 'eye level is buy level',
  'business decode', 'consumer psychology', 'behavioral economics',
  'shrinkflation grocery', 'how supermarkets make money', 'fmi profit margin',
  'save money on groceries', '10 for 10 trick', 'retail economics',
];

async function run() {
  if (!fs.existsSync(VIDEO_PATH)) throw new Error('Missing video: ' + VIDEO_PATH);
  if (!fs.existsSync(THUMB_PATH)) throw new Error('Missing thumbnail: ' + THUMB_PATH);

  const tl = JSON.parse(fs.readFileSync(TIMELINE_PATH, 'utf8'));
  const seen = new Set();
  const chapters = [];
  for (const sc of tl.scenes) {
    if (!seen.has(sc.sec)) {
      seen.add(sc.sec);
      const t = Math.floor(sc.start);
      chapters.push(`${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')} ${sc.ch.replace(/^\d+\s*·\s*/, '')}`);
    }
  }

  const description = `Before you push a shopping cart past the flowers tonight, see how traditional supermarkets operating on razor-thin 1.7% to 2.1% net profit margins use decompression zones, back-corner dairy placement, 48-to-60-inch eye-level slotting real estate, slow music, and checkout fatigue to add an illustrative $38 to quick grocery errands.

CHAPTERS
${chapters.join('\n')}

VERIFIED DATA SOURCES
• FMI — The Food Industry Association benchmarks (~1.7% to 2.1% average supermarket net profit margin), vendor slotting allowances, vertical shelf-placement merchandising research (eye level 48–60 inches, stretch & stoop value shelves), and perimeter vs. center-store traffic flow research.
• Specific Tuesday basket examples ($38 extra slip, $89 checkout total) are clearly labeled illustrative shopper examples.

Which grocery trap catches you most often? Comment below!

#GroceryTraps #BusinessDecode #SupermarketPsychology #SaveMoney #BehavioralEconomics`;

  const { oauth2Client } = await getAuthorizedClient(BD_ACCOUNT_ID);
  const youtube = google.youtube({ version: 'v3', auth: oauth2Client });

  const up = await youtube.videos.insert({
    part: ['snippet', 'status', 'paidProductPlacementDetails'],
    requestBody: {
      snippet: { title: TITLE, description, tags: TAGS, categoryId: '27', defaultLanguage: 'en' },
      status: { privacyStatus: 'private', publishAt: PUBLISH_AT, selfDeclaredMadeForKids: false, containsSyntheticMedia: false, embeddable: true },
      paidProductPlacementDetails: { hasPaidProductPlacement: false },
    },
    media: { body: fs.createReadStream(VIDEO_PATH) },
  });

  const videoId = up?.data?.id;
  await updateVideoThumbnail(BD_ACCOUNT_ID, videoId, THUMB_PATH);

  const mins = Math.floor(tl.totalDuration / 60);
  const secs = Math.round(tl.totalDuration % 60);
  await prisma.video.upsert({
    where: { videoId },
    update: { title: TITLE, description, tags: TAGS, privacyStatus: 'private' },
    create: {
      youtubeAccountId: BD_ACCOUNT_ID, videoId, title: TITLE, description, tags: TAGS,
      categoryId: '27', privacyStatus: 'private', publishedAt: new Date(PUBLISH_AT), duration: `PT${mins}M${secs}S`,
    },
  });

  const res = { videoId, url: `https://youtu.be/${videoId}`, studioUrl: `https://studio.youtube.com/video/${videoId}/edit`, title: TITLE, publishAt: PUBLISH_AT, durationSec: tl.totalDuration };
  fs.writeFileSync(path.join(OUT_DIR, 'youtube_upload_result.json'), JSON.stringify(res, null, 2), 'utf8');
  console.log('VIDEO_05_SCHEDULED:', JSON.stringify(res, null, 2));
}

run().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
