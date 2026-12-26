import cron from 'node-cron';
import { prisma } from '../config/db.js';
import { syncYouTubeAccount } from '../services/syncService.js';
import {
  runAllActiveAutomationRules,
  processDueUploadJobs,
} from '../services/automationService.js';
import {
  processDueSocialPosts,
  syncSocialAccount,
  syncCommentsForSocialAccount,
  syncConversationsForSocialAccount,
} from '../services/socialService.js';
import { processDueScheduledUploads } from '../services/smartUploaderService.js';
import { logger } from '../utils/logger.js';

let started = false;

export function startScheduler() {
  if (started) return;
  started = true;

  // Every 1 minute: check and execute due ScheduledUpload multi-platform jobs + legacy YouTube/social queues
  cron.schedule('* * * * *', async () => {
    try {
      const [schedRes, ytRes, socialRes] = await Promise.all([
        processDueScheduledUploads(),
        processDueUploadJobs(),
        processDueSocialPosts(),
      ]);
      if (schedRes.totalDue > 0) logger.info('Cron ScheduledUpload runner completed', schedRes);
      if (ytRes.totalDue > 0) logger.info('Cron YouTube upload processor completed', ytRes);
      if (socialRes.totalDue > 0) logger.info('Cron Social post publisher completed', socialRes);
    } catch (err) {
      logger.error('Cron upload/social processor failed', err.message);
    }
  });

  // Every 15 minutes: evaluate all active automation rules (comment auto-replies, stuck alerts)
  cron.schedule('*/15 * * * *', async () => {
    try {
      const results = await runAllActiveAutomationRules();
      const totalActions = results.reduce((sum, r) => sum + (r.actionsTaken || 0), 0);
      if (totalActions > 0) {
        logger.info(`Cron automation rules executed: ${totalActions} action(s) taken`);
      }
    } catch (err) {
      logger.error('Cron automation rules runner failed', err.message);
    }
  });

  // Every 15 minutes: auto-sync all connected YouTube accounts & refresh diagnostics
  const syncingAccounts = new Set();
  cron.schedule('*/15 * * * *', async () => {
    try {
      const accounts = await prisma.youTubeAccount.findMany({
        select: { id: true, channelTitle: true },
      });
      for (const account of accounts) {
        if (syncingAccounts.has(account.id)) continue;
        syncingAccounts.add(account.id);
        try {
          await syncYouTubeAccount(account.id, { maxVideos: 50, syncCommentsLimit: 10 });
        } catch (accErr) {
          logger.error(
            `Scheduled auto-sync failed for ${account.channelTitle}: ${accErr.message}`
          );
        } finally {
          syncingAccounts.delete(account.id);
        }
      }
      // Also auto-sync all connected Instagram, Facebook & TikTok accounts
      const socialAccounts = await prisma.socialAccount.findMany({
        select: { id: true, platform: true, accountName: true },
      });
      for (const sAcc of socialAccounts) {
        const key = `social:${sAcc.id}`;
        if (syncingAccounts.has(key)) continue;
        syncingAccounts.add(key);
        try {
          await syncSocialAccount(sAcc.id);
          await syncCommentsForSocialAccount(sAcc.id);
          await syncConversationsForSocialAccount(sAcc.id);
        } catch (sErr) {
          logger.error(
            `Scheduled social auto-sync failed for ${sAcc.platform} (${sAcc.accountName}): ${sErr.message}`
          );
        } finally {
          syncingAccounts.delete(key);
        }
      }
    } catch (err) {
      logger.error('Cron channel auto-sync sweep failed', err.message);
    }
  });

  logger.info('Background cron scheduler started (uploads: 2m, rules: 15m, auto-sync: 15m)');
}
