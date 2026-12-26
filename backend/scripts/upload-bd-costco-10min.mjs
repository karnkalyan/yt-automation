import fs from 'fs';
import path from 'path';
import { google } from 'googleapis';
import { prisma } from '../src/config/db.js';
import { getAuthorizedClient, updateVideoThumbnail } from '../src/services/youtubeService.js';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BACKEND_ROOT = path.resolve(__dirname, '..');

const BD_ACCOUNT_ID = 'cmxzpavdg0p14i24ckphn2ir0';
const VIDEO_PATH = path.join(BACKEND_ROOT, 'uploads', 'shorts', 'business-decode-costco-10min-1080p.mp4');
const THUMB_PATH = path.join(BACKEND_ROOT, 'uploads', 'shorts', 'bd-costco-10min', 'thumbnail-1280x720.jpg');
const OUT_DIR = path.join(BACKEND_ROOT, 'uploads', 'shorts', 'bd-costco-10min');
const PUBLISH_AT = '2026-12-25T14:00:00.000Z';

const TITLE = "How Costco Actually Makes Money (Not From Selling Food)";

const DESCRIPTION = `How does Costco make billions while selling groceries at razor-thin margins? Inside Costco's FY 2024 Form 10-K, membership fees alone ($4.83 billion) equal more than half of Costco's entire $9.29 billion operating income—backed by 136.8 million cardholders and a 92.9% U.S. & Canada renewal rate.

In this animated business documentary from Business Decode, we break down Costco's complete business model, origin story, low-markup psychology, 8-part flywheel, verified FY 2024 financial waterfall ($254.45B revenue down to $7.37B net income), Kirkland Signature moat, and the hidden risks of operating on a ~2.9% net margin.

CHAPTERS
00:00 The Shocking Business Secret (Pay to Shop?)
00:21 The Origin of Costco (1976 Price Club to 1983 Seattle)
01:20 Why Costco Charges Membership Fees ($65 & $130 Tiers)
02:07 The Low-Markup Strategy (Illustrative Example & 10.9% Margin)
02:57 The Power of High Sales Volume (Under 4,000 SKUs)
03:46 The Membership Revenue Reveal (FY 2024 Form 10-K)
04:50 The Customer Psychology & Treasure-Hunt Loop
05:38 The 8-Part Costco Flywheel
06:29 Where the Money Actually Goes (Revenue Is Not Profit)
07:26 Why Competitors Cannot Easily Copy Costco (Kirkland & Scale)
08:16 The Risks & Challenges (Thin Margin & Renewal Stress Test)
09:03 5 Core Business Lessons From Costco
09:39 Business Decode Outro

VERIFIED DATA SOURCE
All company financial metrics cite Costco Wholesale Corporation's Form 10-K for Fiscal Year 2024 (52-week fiscal year ended September 1, 2024): $249.625B Net Sales, $4.828B Membership Fees, $254.453B Total Revenue, $222.358B Merchandise Costs, $22.810B SG&A, $9.285B Operating Income, $7.367B Net Income, 76.2M Paid Household Members, 136.8M Total Cardholders, 92.9% U.S./Canada Renewal Rate, 90.5% Worldwide Renewal Rate, and 890 Warehouses. Pricing comparisons, household savings calculators, and renewal dip scenarios are explicitly labeled illustrative or hypothetical examples.

Subscribe to Business Decode for weekly animated deep dives into how the world's most iconic businesses actually work.

#Costco #BusinessModel #BusinessDecode #FinanceExplained #BusinessDocumentary`;

const TAGS = [
  'how costco makes money',
  'costco business model',
  'costco membership fees',
  'costco business documentary',
  'business decode',
  'costco flywheel',
  'costco 10-k breakdown',
  'kirkland signature',
  'costco vs walmart',
  'retail economics',
  'costco hot dog 1.50',
  'membership business model',
  'animated business documentary',
  'finance explained',
  'warehouse club strategy',
];

async function run() {
  if (!fs.existsSync(VIDEO_PATH)) throw new Error('Missing video: ' + VIDEO_PATH);
  if (!fs.existsSync(THUMB_PATH)) throw new Error('Missing thumbnail: ' + THUMB_PATH);
  if (DESCRIPTION.includes('<') || DESCRIPTION.includes('>')) {
    throw new Error('Description contains forbidden angle brackets < or >');
  }

  const { oauth2Client, account } = await getAuthorizedClient(BD_ACCOUNT_ID);
  const youtube = google.youtube({ version: 'v3', auth: oauth2Client });

  console.log(`Uploading "${TITLE}" (${TITLE.length} chars) to ${account?.channelTitle || BD_ACCOUNT_ID}...`);
  console.log(`Scheduled publishAt: ${PUBLISH_AT}`);

  const up = await youtube.videos.insert({
    part: ['snippet', 'status', 'paidProductPlacementDetails'],
    requestBody: {
      snippet: {
        title: TITLE,
        description: DESCRIPTION,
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
  if (!videoId) throw new Error('Upload succeeded without videoId: ' + JSON.stringify(up?.data));
  console.log(`Uploaded! YouTube Video ID: ${videoId} -> https://youtu.be/${videoId}`);

  // Upload custom 1280x720 thumbnail
  let thumbOk = false;
  try {
    await updateVideoThumbnail(BD_ACCOUNT_ID, videoId, THUMB_PATH);
    thumbOk = true;
    console.log('Custom 1280x720 thumbnail uploaded successfully!');
  } catch (err) {
    console.error('Thumbnail upload error:', err.message);
  }

  // Upsert into Kashtrix DB so it appears immediately in the dashboard
  await prisma.video.upsert({
    where: { videoId },
    update: { title: TITLE, description: DESCRIPTION, tags: TAGS, privacyStatus: 'private' },
    create: {
      youtubeAccountId: BD_ACCOUNT_ID,
      videoId,
      title: TITLE,
      description: DESCRIPTION,
      tags: TAGS,
      categoryId: '27',
      privacyStatus: 'private',
      publishedAt: new Date(PUBLISH_AT),
      duration: 'PT10M0S',
    },
  });

  const record = {
    uploadedAt: new Date().toISOString(),
    channelId: account?.channelId || 'UCQgrbVNv69mukjXG1abmqVw',
    channelTitle: account?.channelTitle || 'Business Decode Youtube',
    youtubeVideoId: videoId,
    url: `https://youtu.be/${videoId}`,
    studioUrl: `https://studio.youtube.com/video/${videoId}/edit`,
    title: TITLE,
    titleLength: TITLE.length,
    privacyStatus: 'private',
    publishAt: PUBLISH_AT,
    thumbnailUploaded: thumbOk,
    disclosures: {
      selfDeclaredMadeForKids: false,
      containsSyntheticMedia: false,
      hasPaidProductPlacement: false,
      embeddable: true,
    },
    tagsCount: TAGS.length,
  };
  fs.writeFileSync(path.join(OUT_DIR, 'youtube_upload_result.json'), JSON.stringify(record, null, 2), 'utf8');
  console.log('UPLOAD_AND_SCHEDULE_COMPLETE:', JSON.stringify(record, null, 2));
}

run()
  .catch((err) => {
    console.error('FAILED:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
