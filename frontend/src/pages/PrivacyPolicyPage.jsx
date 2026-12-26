import { Link } from 'react-router-dom';
import { ShieldCheck, ArrowLeft } from 'lucide-react';

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 py-12 px-4 sm:px-8">
      <div className="max-w-3xl mx-auto bg-white border border-slate-200 rounded-2xl shadow-sm p-8 sm:p-10 space-y-6">
        <div className="flex items-center justify-between border-b border-slate-200 pb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-900 text-white flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Privacy Policy</h1>
              <p className="text-xs text-slate-500">Kashtrix Growth Studio (yt.kashtrix.com) · Effective December 2026</p>
            </div>
          </div>
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-purple-700 hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to App
          </Link>
        </div>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-bold text-slate-900">1. Overview</h2>
          <p>
            Kashtrix Growth Studio (&ldquo;we&rdquo;, &ldquo;our&rdquo;, &ldquo;the Application&rdquo;)
            is a creator analytics, SEO optimization, and scheduled publishing platform available at{' '}
            <strong>https://yt.kashtrix.com</strong>. This Privacy Policy explains what information
            we collect when you authorize your Google / YouTube or social media accounts, how we use
            and protect it, and how you can revoke access or request deletion.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-bold text-slate-900">2. Data We Collect &amp; Google API Scopes</h2>
          <p>
            When you connect a YouTube channel via Google OAuth 2.0, we request only the permissions
            necessary to operate the features you explicitly initiate:
          </p>
          <ul className="list-disc pl-5 space-y-1">
            <li>
              <strong>Google Profile (openid, email, profile):</strong> Your name, email address, and
              avatar to identify your workspace account.
            </li>
            <li>
              <strong>YouTube Data &amp; Force SSL (youtube, youtube.force-ssl):</strong> Channel
              metadata, video titles, descriptions, tags, thumbnails, and comments so you can inspect
              diagnostics, update metadata, and reply to comments.
            </li>
            <li>
              <strong>YouTube Analytics (yt-analytics.readonly):</strong> Views, watch time, average
              view duration, retention curves, and traffic sources to display performance dashboards.
            </li>
            <li>
              <strong>YouTube Upload (youtube.upload):</strong> Uploading and scheduling videos that
              you explicitly create or queue for publishing.
            </li>
          </ul>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-bold text-slate-900">3. How We Use &amp; Store Your Data</h2>
          <p>
            We use your Google and YouTube data strictly to provide analytics, SEO diagnostics, and
            publishing workflows inside your private Kashtrix Growth Studio workspace. We{' '}
            <strong>do not sell, rent, or transfer</strong> your Google user data to third parties or
            data brokers, and we do not use your data for advertising.
          </p>
          <p>
            OAuth access and refresh tokens are encrypted at rest using{' '}
            <strong>AES-256-GCM</strong> encryption and transmitted exclusively over HTTPS/TLS.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-bold text-slate-900">4. Google API Services User Data Policy</h2>
          <p>
            Kashtrix Growth Studio&apos;s use and transfer of information received from Google APIs
            adheres to the{' '}
            <a
              href="https://developers.google.com/terms/api-services-user-data-policy"
              target="_blank"
              rel="noreferrer"
              className="text-purple-700 underline"
            >
              Google API Services User Data Policy
            </a>
            , including the Limited Use requirements.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-bold text-slate-900">5. Data Retention, Revocation &amp; Deletion</h2>
          <p>
            You may revoke Kashtrix Growth Studio&apos;s access to your Google account at any time
            from your{' '}
            <a
              href="https://myaccount.google.com/permissions"
              target="_blank"
              rel="noreferrer"
              className="text-purple-700 underline"
            >
              Google Account Permissions
            </a>{' '}
            page, or disconnect your channel inside the application. To request complete deletion of
            your stored account data, email{' '}
            <a href="mailto:er.kalyankarn@gmail.com" className="text-purple-700 underline">
              er.kalyankarn@gmail.com
            </a>
            .
          </p>
        </section>
      </div>
    </div>
  );
}
