import { Link } from 'react-router-dom';
import { FileText, ArrowLeft } from 'lucide-react';

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 py-12 px-4 sm:px-8">
      <div className="max-w-3xl mx-auto bg-white border border-slate-200 rounded-2xl shadow-sm p-8 sm:p-10 space-y-6">
        <div className="flex items-center justify-between border-b border-slate-200 pb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-900 text-white flex items-center justify-center">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Terms of Service</h1>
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
          <h2 className="text-base font-bold text-slate-900">1. Acceptance of Terms</h2>
          <p>
            By accessing or using Kashtrix Growth Studio (<strong>https://yt.kashtrix.com</strong>),
            you agree to be bound by these Terms of Service and our{' '}
            <Link to="/privacy" className="text-purple-700 underline">
              Privacy Policy
            </Link>
            .
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-bold text-slate-900">2. Authorized Use &amp; Platform Compliance</h2>
          <p>
            Access to Kashtrix Growth Studio is restricted to administrator-verified accounts. Users
            are solely responsible for content uploaded or published through their connected YouTube
            and social media accounts and must comply with the{' '}
            <a
              href="https://www.youtube.com/t/terms"
              target="_blank"
              rel="noreferrer"
              className="text-purple-700 underline"
            >
              YouTube Terms of Service
            </a>
            .
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-bold text-slate-900">3. Contact</h2>
          <p>
            For support or account inquiries, contact{' '}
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
