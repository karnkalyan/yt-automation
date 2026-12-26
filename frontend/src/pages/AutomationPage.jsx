import { useEffect, useState, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Play,
  Trash2,
  Plus,
  Bot,
  UploadCloud,
  CheckCircle2,
  PauseCircle,
  ArrowRight,
  Zap,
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
  Select,
} from '../components/ui/shadcn';
import { AuroraHeader } from '../components/ui/ReactBits';
import DataTable from '../components/ui/DataTable';

export default function AutomationPage() {
  const { activeAccountId } = useAuth();
  const [rules, setRules] = useState([]);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [runningId, setRunningId] = useState(null);

  // New rule form
  const [ruleName, setRuleName] = useState('');
  const [triggerType, setTriggerType] = useState('NEW_COMMENT');
  const [conditionKeyword, setConditionKeyword] = useState('');
  const [minHoursAfterPublish, setMinHoursAfterPublish] = useState(24);
  const [actionType, setActionType] = useState('AUTO_REPLY');
  const [replyTemplate, setReplyTemplate] = useState('');
  const [useAi, setUseAi] = useState(true);
  const [autoApply, setAutoApply] = useState(false);

  const loadRules = useCallback(async () => {
    if (!activeAccountId) return;
    try {
      const rulesRes = await api.listRules(activeAccountId);
      setRules(rulesRes.rules || []);
    } catch (err) {
      setError(`Load error: ${err.message}`);
    }
  }, [activeAccountId]);

  useEffect(() => {
    loadRules();
  }, [loadRules]);

  const handleCreateRule = async (e) => {
    e.preventDefault();
    if (!activeAccountId || !ruleName.trim()) return;
    setNotice('');
    setError('');
    try {
      await api.createRule({
        youtubeAccountId: activeAccountId,
        name: ruleName.trim(),
        triggerType,
        conditionKeyword: conditionKeyword.trim() || null,
        minHoursAfterPublish: Number(minHoursAfterPublish) || 24,
        actionType,
        actionPayload: {
          replyTemplate: replyTemplate.trim() || undefined,
          useAi,
          autoApply,
        },
        isActive: true,
      });
      setRuleName('');
      setConditionKeyword('');
      setReplyTemplate('');
      setNotice('Automation rule created & activated.');
      await loadRules();
    } catch (err) {
      setError(`Rule creation failed: ${err.message}`);
    }
  };

  const handleToggleRule = async (rule) => {
    try {
      await api.updateRule(rule.id, { isActive: !rule.isActive });
      await loadRules();
    } catch (err) {
      setError(`Toggle failed: ${err.message}`);
    }
  };

  const handleRunRule = async (ruleId) => {
    setRunningId(ruleId);
    setNotice('');
    setError('');
    try {
      const res = await api.runRuleNow(ruleId);
      setNotice(`Rule "${res.result.name}" ran: ${res.result.actionsTaken} action(s) executed.`);
      await loadRules();
    } catch (err) {
      setError(`Rule run error: ${err.message}`);
    } finally {
      setRunningId(null);
    }
  };

  const handleDeleteRule = async (ruleId) => {
    if (!window.confirm('Delete this automation rule?')) return;
    try {
      await api.deleteRule(ruleId);
      setNotice('Automation rule deleted.');
      await loadRules();
    } catch (err) {
      setError(`Delete failed: ${err.message}`);
    }
  };

  const columns = useMemo(
    () => [
      {
        key: 'name',
        header: 'Rule Name',
        sortable: true,
        render: (r) => (
          <div>
            <p className="font-semibold text-slate-100">{r.name}</p>
            {r.conditionKeyword && (
              <p className="text-[11px] text-slate-400 mt-0.5">
                Keyword filter: <code className="text-emerald-300">{r.conditionKeyword}</code>
              </p>
            )}
          </div>
        ),
      },
      {
        key: 'triggerType',
        header: 'Trigger → Action',
        sortable: true,
        render: (r) => (
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="default">{r.triggerType}</Badge>
            <ArrowRight className="w-3 h-3 text-slate-500" />
            <Badge variant="brand">{r.actionType}</Badge>
          </div>
        ),
      },
      {
        key: 'isActive',
        header: 'Status',
        sortable: true,
        render: (r) => (
          <button type="button" onClick={() => handleToggleRule(r)}>
            {r.isActive ? (
              <Badge variant="success">
                <CheckCircle2 className="w-3 h-3" /> Active
              </Badge>
            ) : (
              <Badge variant="default">
                <PauseCircle className="w-3 h-3" /> Paused
              </Badge>
            )}
          </button>
        ),
      },
      {
        key: 'lastRunAt',
        header: 'Last Executed',
        sortable: true,
        render: (r) => (
          <span className="text-slate-400">
            {r.lastRunAt ? new Date(r.lastRunAt).toLocaleString() : 'Never'}
          </span>
        ),
      },
      {
        key: 'actions',
        header: 'Controls',
        align: 'right',
        render: (r) => (
          <div className="inline-flex items-center gap-1.5">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => handleRunRule(r.id)}
              disabled={runningId === r.id}
            >
              <Play className="w-3 h-3" />
              {runningId === r.id ? 'Running...' : 'Run Now'}
            </Button>
            <button
              type="button"
              onClick={() => handleDeleteRule(r.id)}
              title="Delete Rule"
              className="p-2 rounded-lg bg-slate-800 hover:bg-rose-600/30 text-rose-400"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ),
      },
    ],
    [runningId]
  );

  return (
    <div className="w-full max-w-[1680px] mx-auto space-y-5">
      <AuroraHeader
        title="Automation & Workflows"
        subtitle="Configure automated comment responders, stuck-video AI rewrite triggers & background channel guardrails"
        badge={
          <Badge variant="brand">
            <Bot className="w-3 h-3" />
            {rules.filter((r) => r.isActive).length} Active Rule
            {rules.filter((r) => r.isActive).length === 1 ? '' : 's'}
          </Badge>
        }
        actions={
          <Link to="/upload">
            <Button variant="secondary" size="sm">
              <UploadCloud className="w-3.5 h-3.5 text-zinc-400" />
              Open Dedicated Uploader &amp; Publisher
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
        }
      />

      {notice && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300">
          {notice}
        </div>
      )}
      {error && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Rule Builder */}
        <Card className="xl:col-span-4 h-fit">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Plus className="w-4 h-4 text-zinc-400" />
              Create Automation Rule
            </CardTitle>
            <CardDescription>
              Trigger AI replies or SEO optimization automatically when conditions match
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateRule} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Rule Name *</label>
                <Input
                  required
                  value={ruleName}
                  onChange={(e) => setRuleName(e.target.value)}
                  placeholder="e.g. Auto-Reply to Pricing & Demo Questions"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Trigger</label>
                  <Select
                    value={triggerType}
                    onChange={(e) => setTriggerType(e.target.value)}
                    className="w-full text-xs"
                  >
                    <option value="NEW_COMMENT">NEW_COMMENT</option>
                    <option value="STUCK_VIDEO_ALERT">STUCK_VIDEO_ALERT</option>
                    <option value="SCHEDULED_UPLOAD">SCHEDULED_UPLOAD</option>
                  </Select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Action</label>
                  <Select
                    value={actionType}
                    onChange={(e) => setActionType(e.target.value)}
                    className="w-full text-xs"
                  >
                    <option value="AUTO_REPLY">AUTO_REPLY</option>
                    <option value="AI_REWRITE_METADATA">AI_REWRITE_METADATA</option>
                    <option value="SET_PRIVACY">SET_PRIVACY</option>
                  </Select>
                </div>
              </div>

              {triggerType === 'NEW_COMMENT' && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Keyword Filter (optional)
                    </label>
                    <Input
                      value={conditionKeyword}
                      onChange={(e) => setConditionKeyword(e.target.value)}
                      placeholder="e.g. price, link, demo, code"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useAi}
                      onChange={(e) => setUseAi(e.target.checked)}
                    />
                    Generate natural reply with Gemini AI
                  </label>
                  {!useAi && (
                    <Input
                      value={replyTemplate}
                      onChange={(e) => setReplyTemplate(e.target.value)}
                      placeholder="Static reply template..."
                    />
                  )}
                </>
              )}

              {triggerType === 'STUCK_VIDEO_ALERT' && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Min Hours After Publish
                    </label>
                    <Input
                      type="number"
                      value={minHoursAfterPublish}
                      onChange={(e) => setMinHoursAfterPublish(e.target.value)}
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoApply}
                      onChange={(e) => setAutoApply(e.target.checked)}
                    />
                    Auto-apply AI rewrite live to YouTube
                  </label>
                </>
              )}

              <Button
                type="submit"
                variant="brand"
                className="w-full"
                disabled={!activeAccountId}
              >
                <Zap className="w-4 h-4" />
                Save &amp; Activate Rule
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Configured Rules DataTable */}
        <div className="xl:col-span-8">
          <DataTable
            data={rules}
            columns={columns}
            searchPlaceholder="Search rules by name, trigger, action, keyword..."
            searchKeys={['name', 'triggerType', 'actionType', 'conditionKeyword']}
            defaultSortKey="lastRunAt"
            defaultSortDir="desc"
            defaultPageSize={10}
            emptyMessage="No automation rules configured yet. Create your first workflow rule on the left."
          />
        </div>
      </div>
    </div>
  );
}
