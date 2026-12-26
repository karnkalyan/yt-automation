import fs from 'fs';
import path from 'path';
import { google } from 'googleapis';
import { prisma } from '../src/config/db.js';
import { getAuthorizedClient } from '../src/services/youtubeService.js';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BACKEND_ROOT = path.resolve(__dirname, '..');

const KG_ACCOUNT_ID = 'cmxu0m8xd0002i24sux3rym4z';
const OUT_DIR = path.join(BACKEND_ROOT, 'uploads', 'shorts', 'kashu-voiced-v2');
const MANIFEST = path.join(OUT_DIR, 'manifest.json');

async function run() {
  const specs = JSON.parse(fs.readFileSync(MANIFEST, 'utf8'));
  const { oauth2Client } = await getAuthorizedClient(KG_ACCOUNT_ID);
  const youtube = google.youtube({ version: 'v3', auth: oauth2Client });

  const uploaded = [];
  for (const sp of specs) {
    if (!fs.existsSync(sp.outPath)) throw new Error('Missing video: ' + sp.outPath);
    const description = `${sp.commentPrompt}

${sp.beats.map((b) => b[2]).join(' ')}

Subscribe to Kashu Gaming for daily voiced GTA 6 secrets, Easter eggs, and stunts!

#Shorts #GTA6 #GTAVI #GTA6Secrets #GamingShorts`;

    console.log(`Uploading "${sp.title}" -> scheduled for ${sp.publishAt}...`);
    const up = await youtube.videos.insert({
      part: ['snippet', 'status', 'paidProductPlacementDetails'],
      requestBody: {
        snippet: {
          title: sp.title,
          description,
          tags: sp.tags,
          categoryId: '20', // Gaming
          defaultLanguage: 'en',
        },
        status: {
          privacyStatus: 'private',
          publishAt: sp.publishAt,
          selfDeclaredMadeForKids: false,
          containsSyntheticMedia: false,
          embeddable: true,
        },
        paidProductPlacementDetails: {
          hasPaidProductPlacement: false,
        },
      },
      media: { body: fs.createReadStream(sp.outPath) },
    });

    const videoId = up?.data?.id;
    console.log(`  Uploaded: ${videoId} (https://youtu.be/${videoId}) -> ${sp.publishAt}`);

    await prisma.video.upsert({
      where: { videoId },
      update: { title: sp.title, description, tags: sp.tags, privacyStatus: 'private' },
      create: {
        youtubeAccountId: KG_ACCOUNT_ID,
        videoId,
        title: sp.title,
        description,
        tags: sp.tags,
        categoryId: '20',
        privacyStatus: 'private',
        publishedAt: new Date(sp.publishAt),
        duration: `PT${Math.round(sp.actualDuration)}S`,
      },
    });
    uploaded.push({ id: sp.id, videoId, title: sp.title, publishAt: sp.publishAt });
  }

  fs.writeFileSync(path.join(OUT_DIR, 'youtube_upload_results.json'), JSON.stringify(uploaded, null, 2), 'utf8');
  console.log('ALL 3 KASHU GAMING VOICED SHORTS SCHEDULED (24H APART):', JSON.stringify(uploaded, null, 2));
}

run().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
