import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { PlatformProvider, usePlatform } from './context/PlatformContext';
import { ThemeProvider } from './context/ThemeContext';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import PrivacyPolicyPage from './pages/PrivacyPolicyPage';
import TermsPage from './pages/TermsPage';
import AuthCallbackPage from './pages/AuthCallbackPage';
import DashboardPage from './pages/DashboardPage';
import SocialHubPage from './pages/SocialHubPage';
import PlatformWorkspacePage from './pages/PlatformWorkspacePage';
import SocialPostDetailPage from './pages/SocialPostDetailPage';
import YouTubePreviewPage from './pages/YouTubePreviewPage';
import ChannelStudioPage from './pages/ChannelStudioPage';
import VideosPage from './pages/VideosPage';
import VideoDetailPage from './pages/VideoDetailPage';
import ShortsStudioPage from './pages/ShortsStudioPage';
import ScriptLabPage from './pages/ScriptLabPage';
import CommentsPage from './pages/CommentsPage';
import AutomationPage from './pages/AutomationPage';
import McpSettingsPage from './pages/McpSettingsPage';

// Dedicated Social Platform Subpages (full parity with YouTube!)
import SocialOverviewPage from './pages/social/SocialOverviewPage';
import SocialProfilePreviewPage from './pages/social/SocialProfilePreviewPage';
import SocialBrandingPage from './pages/social/SocialBrandingPage';
import SocialPostsPage from './pages/social/SocialPostsPage';
import SocialCommentsPage from './pages/social/SocialCommentsPage';
import SocialMessagesPage from './pages/social/SocialMessagesPage';
import ReportsPage from './pages/ReportsPage';
import MediaGalleryPage from './pages/MediaGalleryPage';
import UploadStudioPage from './pages/UploadStudioPage';
import VideoEditorPage from './pages/VideoEditorPage';
import YtSkillsPage from './pages/YtSkillsPage';
import AdminPanelPage from './pages/AdminPanelPage';

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center text-sm">
        Loading session...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function PlatformSwitch({ youtube, social }) {
  const { activePlatform } = usePlatform();
  return activePlatform === 'YOUTUBE' ? youtube : social;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <PlatformProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/privacy" element={<PrivacyPolicyPage />} />
              <Route path="/terms" element={<TermsPage />} />
              <Route path="/auth/callback" element={<AuthCallbackPage />} />
              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <Layout />
                  </ProtectedRoute>
                }
              >
                <Route
                  index
                  element={
                    <PlatformSwitch
                      youtube={<DashboardPage />}
                      social={<SocialOverviewPage />}
                    />
                  }
                />
                <Route
                  path="channel-preview"
                  element={
                    <PlatformSwitch
                      youtube={<YouTubePreviewPage />}
                      social={<SocialProfilePreviewPage />}
                    />
                  }
                />
                <Route
                  path="channel-studio"
                  element={
                    <PlatformSwitch
                      youtube={<ChannelStudioPage />}
                      social={<SocialBrandingPage />}
                    />
                  }
                />
                <Route
                  path="videos"
                  element={
                    <PlatformSwitch
                      youtube={<VideosPage />}
                      social={<SocialPostsPage />}
                    />
                  }
                />
                <Route path="videos/:id" element={<VideoDetailPage />} />
                <Route path="social/posts/:id" element={<SocialPostDetailPage />} />
                <Route path="shorts-studio" element={<ShortsStudioPage />} />
                <Route path="script-lab" element={<ScriptLabPage />} />
                <Route path="yt-skills" element={<YtSkillsPage />} />
                <Route
                  path="comments"
                  element={
                    <PlatformSwitch
                      youtube={<CommentsPage />}
                      social={<SocialCommentsPage />}
                    />
                  }
                />
                <Route path="messages" element={<SocialMessagesPage />} />
                <Route path="reports" element={<ReportsPage />} />
                <Route path="media" element={<MediaGalleryPage />} />
                <Route path="editor" element={<VideoEditorPage />} />
                <Route path="upload" element={<UploadStudioPage />} />
                <Route path="automation" element={<AutomationPage />} />
                <Route path="social-hub" element={<SocialHubPage />} />
                <Route path="platform/:platform" element={<PlatformWorkspacePage />} />
                <Route path="admin" element={<AdminPanelPage />} />
                <Route path="mcp" element={<McpSettingsPage />} />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </PlatformProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
