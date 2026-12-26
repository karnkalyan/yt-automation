import { useState, useEffect, useMemo } from 'react';
import {
  Copy,
  Check,
  RefreshCw,
  Terminal,
  Search,
  KeyRound,
  Cpu,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
  Badge,
  Input,
} from '../components/ui/shadcn';
import { AuroraHeader } from '../components/ui/ReactBits';

export default function McpSettingsPage() {
  const { user, refreshUser } = useAuth();
  const [copied, setCopied] = useState('');
  const [rotating, setRotating] = useState(false);
  const [catalog, setCatalog] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  const apiKey = user?.mcpApiKey || '';

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await api.getMcpCatalog();
        if (active) setCatalog(res);
      } catch {
        // leave empty state gracefully
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const tools = catalog?.tools || [];

  const categories = useMemo(() => {
    const set = new Set(tools.map((t) => t.category || 'General'));
    return ['ALL', ...Array.from(set)];
  }, [tools]);

  const filteredTools = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tools.filter((t) => {
      if (categoryFilter !== 'ALL' && (t.category || 'General') !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        (t.description || '').toLowerCase().includes(q) ||
        (t.category || '').toLowerCase().includes(q)
      );
    });
  }, [tools, search, categoryFilter]);

  const groupedTools = useMemo(() => {
    const map = new Map();
    for (const t of filteredTools) {
      const cat = t.category || 'General';
      if (!map.has(cat)) map.set(cat, []);
      map.get(cat).push(t);
    }
    return Array.from(map.entries());
  }, [filteredTools]);

  const httpConfigSnippet = JSON.stringify(
    {
      mcpServers: {
        'kashtrix-social-studio': {
          url: `${window.location.origin.replace(':5173', ':4000')}/mcp`,
          headers: {
            'X-MCP-API-Key': apiKey,
          },
        },
      },
    },
    null,
    2
  );

  const stdioConfigSnippet = JSON.stringify(
    {
      mcpServers: {
        'kashtrix-social-studio': {
          command: 'node',
          args: ['src/mcp/server.js'],
          cwd: '/absolute/path/to/yt-automation/backend',
          env: {
            MCP_API_KEY: apiKey,
          },
        },
      },
    },
    null,
    2
  );

  const copyText = async (label, value) => {
    await navigator.clipboard.writeText(value);
    setCopied(label);
    setTimeout(() => setCopied(''), 2000);
  };

  const handleRotate = async () => {
    setRotating(true);
    try {
      await api.rotateMcpKey();
      await refreshUser();
    } finally {
      setRotating(false);
    }
  };

  return (
    <div className="w-full max-w-[1680px] mx-auto space-y-5">
      <AuroraHeader
        title="Authenticated MCP Server"
        subtitle="Connect Claude Desktop, Cursor, or Antigravity directly to Kashtrix with full analytics, sync, script CRUD, cross-posting & video studio tool coverage"
        badge={
          <Badge variant="brand">
            <Cpu className="w-3 h-3" />
            {catalog?.server || 'kashtrix-mcp'} v{catalog?.version || '2.7.0'} · {tools.length}{' '}
            Live Tools
          </Badge>
        }
      />

      {/* API Key Box */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-zinc-400" />
              Your Personal X-MCP-API-Key
            </CardTitle>
            <CardDescription>
              Multi-user isolated key scoped strictly to your connected YouTube, Facebook,
              Instagram &amp; TikTok accounts
            </CardDescription>
          </div>
          <Button variant="secondary" size="sm" onClick={handleRotate} disabled={rotating}>
            <RefreshCw className={`w-3.5 h-3.5 ${rotating ? 'animate-spin' : ''}`} />
            Rotate Key
          </Button>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
            <code className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm font-mono text-emerald-300 overflow-x-auto">
              {apiKey || 'Loading key...'}
            </code>
            <Button variant="brand" onClick={() => copyText('key', apiKey)} disabled={!apiKey}>
              {copied === 'key' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied === 'key' ? 'Copied' : 'Copy Key'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Config Snippets */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="text-sm">Streamable HTTP MCP Config</CardTitle>
              <CardDescription>Recommended for Cursor, Antigravity &amp; remote clients</CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={() => copyText('http', httpConfigSnippet)}>
              {copied === 'http' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              Copy JSON
            </Button>
          </CardHeader>
          <CardContent>
            <pre className="bg-slate-950 border border-slate-800 rounded-xl p-4 text-xs font-mono text-slate-300 overflow-x-auto">
              {httpConfigSnippet}
            </pre>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="text-sm">Stdio MCP Config</CardTitle>
              <CardDescription>Direct local process transport for Claude Desktop</CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={() => copyText('stdio', stdioConfigSnippet)}>
              {copied === 'stdio' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              Copy JSON
            </Button>
          </CardHeader>
          <CardContent>
            <pre className="bg-slate-950 border border-slate-800 rounded-xl p-4 text-xs font-mono text-slate-300 overflow-x-auto">
              {stdioConfigSnippet}
            </pre>
          </CardContent>
        </Card>
      </div>

      {/* Live Registered Tools Reference (loaded from /api/mcp/catalog) */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-emerald-400" />
                Live Registered MCP Tools ({filteredTools.length} / {tools.length})
              </CardTitle>
              <CardDescription>
                Dynamically queried from the live Kashtrix MCP server registry — zero hardcoded
                mocks
              </CardDescription>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-60">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search tools or descriptions..."
                  className="pl-8 h-8"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 pt-2">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                  categoryFilter === cat
                    ? 'btn-primary-ink border-transparent'
                    : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-100'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="h-24 rounded-xl bg-slate-950 border border-slate-800 animate-pulse" />
              ))}
            </div>
          ) : groupedTools.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">
              No MCP tools matched your search.
            </p>
          ) : (
            groupedTools.map(([category, list]) => (
              <div key={category} className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-3.5 h-3.5 text-zinc-400" />
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    {category} ({list.length})
                  </h4>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                  {list.map((t) => (
                    <div
                      key={t.name}
                      className="p-4 rounded-xl bg-zinc-950/75 border border-zinc-800 hover:border-zinc-700 transition-colors flex flex-col justify-between gap-2"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <code className="text-xs font-bold text-emerald-300 break-all">
                            {t.name}
                          </code>
                          <button
                            type="button"
                            onClick={() => copyText(`tool-${t.name}`, t.name)}
                            className="text-slate-500 hover:text-white shrink-0"
                            title="Copy tool name"
                          >
                            {copied === `tool-${t.name}` ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                        <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                          {t.description}
                        </p>
                      </div>
                      {Array.isArray(t.params) && t.params.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-2 border-t border-slate-800/80">
                          {t.params.map((p) => (
                            <span
                              key={p}
                              className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-300"
                            >
                              {p}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
