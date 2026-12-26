import fs from 'fs';
import path from 'path';
import { google } from 'googleapis';
import { prisma } from '../src/config/db.js';
import { getAuthorizedClient, updateVideoThumbnail } from '../src/services/youtubeService.js';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BACKEND_ROOT = path.resolve(__dirname, '..');

const BD_ACCOUNT_ID = 'cmxzpavdg0p14i24ckphn2ir0';
const VIDEO_PATH = path.join(BACKEND_ROOT, 'uploads', 'shorts', 'business-decode-airport-traps-10min-1080p.mp4');
const THUMB_PATH = path.join(BACKEND_ROOT, 'uploads', 'shorts', 'bd-airport-traps-10min', 'thumbnail-1280x720.jpg');
const OUT_DIR = path.join(BACKEND_ROOT, 'uploads', 'shorts', 'bd-airport-traps-10min');
const TIMELINE_PATH = path.join(OUT_DIR, 'timeline.json');
const PUBLISH_AT = '2026-12-26T14:00:00.000Z';

const TITLE = '7 Traps Airports Use To Drain Your Wallet';

const TAGS = [
  'airport traps',
  'why airport food is so expensive',
  'airport psychology tricks',
  'airport duty free scam',
  'gruen transfer airports',
  'how airports make money',
  'non aeronautical revenue',
  'business decode',
  'consumer psychology',
  'airport parking fees',
  'airport currency exchange trap',
  'travel money saving tips',
  'business documentary',
  'behavioral economics',
  'airport terminal design',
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

  const description = `Before you buy coffee or water at Terminal 4, see how modern airport terminals use environmental psychology, forced curved walkways, missing clocks, and Minimum Annual Guarantee (MAG) retail leases to turn a spare hour before boarding into record spending.

In this Business Decode episode, we break down all 7 airport design and pricing traps—backed by Airports Council International (ACI World) non-aeronautical revenue figures—and 5 simple habits that protect your wallet on every flight.

CHAPTERS
${chapters.join('\n')}

VERIFIED DATA & RESEARCH SOURCES
• Airports Council International (ACI World) Airport Economics Data: non-aeronautical revenue represents roughly 36% to 40% of global airport revenue (nearly half at major commercial hubs), broken down across Car Parking (~24.1%), Retail Concessions (~23.1%), Property/Rent (~15.8%), Food & Beverage (~6.3%), and Other (~30.7%).
• Environmental psychology & aviation design literature: Mehrabian-Russell lighting/arousal model, Gruen Transfer curved corridor disorientation, and dwell-time revenue elasticity.
• Specific dollar receipts ($9 water, $18 sandwich, $47 morning basket, $140 garage example) are clearly labeled illustrative traveler examples.

What is the worst price you ever paid inside an airport? Drop your story in the comments!

#AirportTraps #BusinessDecode #ConsumerPsychology #BehavioralEconomics #TravelTips`;

  const { oauth2Client, account } = await getAuthorizedClient(BD_ACCOUNT_ID);
  const youtube = google.youtube({ version: 'v3', auth: oauth2Client });

  console.log(`Uploading "${TITLE}" (${TITLE.length} chars) to ${account?.channelTitle || BD_ACCOUNT_ID} for ${PUBLISH_AT}...`);
  const up = await youtube.videos.insert({
    part: ['snippet', 'status', 'paidProductPlacementDetails'],
    requestBody: {
      snippet: {
        title: TITLE,
        description,
        tags: TAGS,
        categoryId: '27',
        defaultLanguage: 'en',
      },
      status: {
        privacyStatus: 'private',
        publishAt: PUBLISH_AT,
        selfDeclaredMadeForKids: false,
        containsSyntheticMedia: false,
        embeddable: true,
      },
      paidProductPlacementDetails: {
        hasPaidProductPlacement: false,
      },
    },
    media: { body: fs.createReadStream(VIDEO_PATH) },
  });

  const videoId = up?.data?.id;
  if (!videoId) throw new Error('Missing videoId');
  console.log(`Uploaded! Video ID: ${videoId} -> https://youtu.be/${videoId}`);

  await updateVideoThumbnail(BD_ACCOUNT_ID, videoId, THUMB_PATH);
  console.log('Custom 1280x720 thumbnail uploaded!');

  await prisma.video.upsert({
    where: { videoId },
    update: { title: TITLE, description, tags: TAGS, privacyStatus: 'private' },
    create: {
      youtubeAccountId: BD_ACCOUNT_ID,
      videoId,
      title: TITLE,
      description,
      tags: TAGS,
      categoryId: '27',
      privacyStatus: 'private',
      publishedAt: new Date(PUBLISH_AT),
      duration: 'PT8M30S',
    },
  });

  const res = {
    uploadedAt: new Date().toISOString(),
    videoId,
    url: `https://youtu.be/${videoId}`,
    studioUrl: `https://studio.youtube.com/video/${videoId}/edit`,
    title: TITLE,
    publishAt: PUBLISH_AT,
    thumbnail: THUMB_PATH,
  };
  fs.writeFileSync(path.join(OUT_DIR, 'youtube_upload_result.json'), JSON.stringify(res, null, 2), 'utf8');
  console.log('VIDEO_04_SCHEDULED:', JSON.stringify(res, null, 2));
}

run().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
