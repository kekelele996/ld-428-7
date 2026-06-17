import { Tab } from '@headlessui/react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

import {
  getPendingList,
  getReviewLogs,
  getReviewStats,
  submitBatchReview,
  submitReview,
} from '../api/review';
import { EmptyState } from '../components/common/EmptyState';
import { StatCard } from '../components/common/StatCard';
import { ReviewResult, ReviewStatus } from '../types/enums';
import type { PendingItem, ReviewLogItem, ReviewStats, TargetType } from '../types/review';

const reviewStatusLabel: Record<string, string> = {
  [ReviewStatus.Pending]: '待审核',
  [ReviewStatus.Approved]: '已通过',
  [ReviewStatus.Rejected]: '已驳回',
  [ReviewStatus.NeedsReview]: '需复审',
};

const reviewStatusTone: Record<string, string> = {
  [ReviewStatus.Pending]: 'bg-amber-100 text-amber-700',
  [ReviewStatus.Approved]: 'bg-moss text-rice',
  [ReviewStatus.Rejected]: 'bg-clay text-rice',
  [ReviewStatus.NeedsReview]: 'bg-lapis text-rice',
};

const resultLabel: Record<string, string> = {
  [ReviewResult.Approved]: '通过',
  [ReviewResult.Rejected]: '驳回',
  [ReviewResult.Flagged]: '标记需复审',
};

function formatDate(date: string | Date) {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function ReviewStatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${reviewStatusTone[status] ?? 'bg-ink/10 text-ink'}`}>
      {reviewStatusLabel[status] ?? status}
    </span>
  );
}

function TargetTypeBadge({ type }: { type: TargetType }) {
  const tone = type === 'Artwork' ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700';
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${tone}`}>{type === 'Artwork' ? '作品' : '展览'}</span>;
}

function ResultBadge({ result }: { result: ReviewResult }) {
  const tone: Record<ReviewResult, string> = {
    [ReviewResult.Approved]: 'bg-moss text-rice',
    [ReviewResult.Rejected]: 'bg-clay text-rice',
    [ReviewResult.Flagged]: 'bg-lapis text-rice',
  };
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${tone[result]}`}>{resultLabel[result]}</span>;
}

interface ActionModalProps {
  item: PendingItem | null;
  defaultResult?: ReviewResult;
  onClose: () => void;
  onConfirm: (result: ReviewResult, comment: string) => Promise<void>;
}

function ActionModal({ item, defaultResult = ReviewResult.Approved, onClose, onConfirm }: ActionModalProps) {
  const [result, setResult] = useState<ReviewResult>(defaultResult);
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setResult(defaultResult);
    setComment('');
  }, [item, defaultResult]);

  if (!item) return null;

  const handleConfirm = async () => {
    setLoading(true);
    try {
      await onConfirm(result, comment);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4">
      <div className="w-full max-w-lg bg-rice p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="font-display text-2xl">{resultLabel[result]}确认</h3>
            <p className="mt-1 text-sm text-ink/60">
              <TargetTypeBadge type={item.targetType} /> <span className="ml-2">{item.title}</span>
            </p>
          </div>
          <button onClick={onClose} className="text-ink/40 hover:text-ink">✕</button>
        </div>

        <div className="mt-5 space-y-4">
          <div>
            <label className="mb-2 block text-sm font-semibold">审核结果</label>
            <div className="flex gap-2">
              {[ReviewResult.Approved, ReviewResult.Rejected, ReviewResult.Flagged].map((r) => (
                <button
                  key={r}
                  onClick={() => setResult(r)}
                  className={`px-4 py-2 text-sm font-semibold transition ${
                    result === r ? 'bg-ink text-rice' : 'bg-ink/5 text-ink hover:bg-ink/10'
                  }`}
                >
                  {resultLabel[r]}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold">审核意见（可选）</label>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={4}
              className="w-full border border-ink/20 bg-rice px-4 py-3 outline-none focus:border-clay"
              placeholder="填写审核理由或备注..."
            />
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button onClick={onClose} className="px-5 py-2.5 text-sm font-semibold hover:bg-ink/5">
            取消
          </button>
          <button
            onClick={handleConfirm}
            disabled={loading}
            className="bg-ink px-5 py-2.5 text-sm font-semibold text-rice hover:bg-clay disabled:opacity-50"
          >
            {loading ? '提交中...' : '确认提交'}
          </button>
        </div>
      </div>
    </div>
  );
}

interface PendingCardProps {
  item: PendingItem;
  selected: boolean;
  onSelect: () => void;
  onAction: (item: PendingItem, defaultResult: ReviewResult) => void;
}

function PendingCard({ item, selected, onSelect, onAction }: PendingCardProps) {
  const thumb = item.targetType === 'Artwork' ? item.imageUrl : item.coverUrl;
  const detailLink = item.targetType === 'Artwork' ? `/artwork/${item.id}` : `/exhibition/${item.id}`;

  return (
    <article className={`border ${selected ? 'border-clay' : 'border-ink/15'} bg-rice transition`}>
      <div className="flex gap-4 p-4">
        <label className="mt-1 cursor-pointer">
          <input type="checkbox" checked={selected} onChange={onSelect} className="h-4 w-4 accent-clay" />
        </label>

        {thumb ? (
          <Link to={detailLink} className="shrink-0">
            <img src={thumb} alt={item.title} className="h-28 w-28 object-cover" />
          </Link>
        ) : (
          <div className="flex h-28 w-28 shrink-0 items-center justify-center bg-ink/5 text-xs text-ink/40">
            无预览图
          </div>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <TargetTypeBadge type={item.targetType} />
                <ReviewStatusBadge status={item.reviewStatus} />
              </div>
              <Link to={detailLink} className="mt-2 block">
                <h3 className="truncate font-display text-xl text-ink hover:text-clay">{item.title}</h3>
              </Link>
            </div>
            <span className="text-xs text-ink/50">{formatDate(item.createdAt)}</span>
          </div>

          <p className="mt-2 line-clamp-2 text-sm text-ink/70">{item.description}</p>

          {item.tags && item.tags.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {item.tags.slice(0, 5).map((tag) => (
                <span key={tag} className="bg-ink/5 px-2 py-0.5 text-xs text-ink/60">#{tag}</span>
              ))}
            </div>
          )}

          <div className="mt-3 flex items-center justify-between gap-3">
            <span className="text-xs text-ink/50">
              创作者：{item.creatorName ?? item.creatorId} · 状态：{item.status}
            </span>
            <div className="flex gap-2">
              <button
                onClick={() => onAction(item, ReviewResult.Flagged)}
                className="border border-lapis px-3 py-1.5 text-xs font-semibold text-lapis hover:bg-lapis hover:text-rice"
              >
                需复审
              </button>
              <button
                onClick={() => onAction(item, ReviewResult.Rejected)}
                className="border border-clay px-3 py-1.5 text-xs font-semibold text-clay hover:bg-clay hover:text-rice"
              >
                驳回
              </button>
              <button
                onClick={() => onAction(item, ReviewResult.Approved)}
                className="bg-moss px-3 py-1.5 text-xs font-semibold text-rice hover:opacity-90"
              >
                通过
              </button>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

export function ReviewCenter() {
  const [pendingItems, setPendingItems] = useState<PendingItem[]>([]);
  const [logs, setLogs] = useState<ReviewLogItem[]>([]);
  const [stats, setStats] = useState<ReviewStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [filterType, setFilterType] = useState<'all' | TargetType>('all');
  const [actionModal, setActionModal] = useState<{ item: PendingItem | null; defaultResult: ReviewResult } | null>(null);
  const [batchComment, setBatchComment] = useState('');
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [pendingResult, logsResult, statsResult] = await Promise.all([
        getPendingList(),
        getReviewLogs(),
        getReviewStats(),
      ]);
      setPendingItems(pendingResult);
      setLogs(logsResult);
      setStats(statsResult);
    } catch (err) {
      showToast('error', '加载数据失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3000);
  };

  const filteredItems = useMemo(() => {
    if (filterType === 'all') return pendingItems;
    return pendingItems.filter((item) => item.targetType === filterType);
  }, [pendingItems, filterType]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === filteredItems.length && filteredItems.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredItems.map((i) => i.id)));
    }
  };

  const handleSingleAction = async (result: ReviewResult, comment: string) => {
    if (!actionModal?.item) return;
    try {
      const res = await submitReview(actionModal.item.targetType, actionModal.item.id, result, comment);
      if (res.success) {
        showToast('success', '审核成功');
        setActionModal(null);
        void loadAll();
        setSelectedIds((prev) => {
          const next = new Set(prev);
          next.delete(actionModal.item!.id);
          return next;
        });
      } else {
        showToast('error', res.message);
      }
    } catch {
      showToast('error', '审核操作失败');
    }
  };

  const handleBatchAction = async (result: ReviewResult) => {
    if (selectedIds.size === 0) {
      showToast('error', '请先选择要操作的条目');
      return;
    }
    const items = pendingItems
      .filter((i) => selectedIds.has(i.id))
      .map((i) => ({ targetType: i.targetType, targetId: i.id }));

    try {
      const res = await submitBatchReview(items, result, batchComment);
      showToast('success', `批量完成：成功 ${res.success} 条，失败 ${res.failed} 条`);
      setBatchComment('');
      setSelectedIds(new Set());
      void loadAll();
    } catch {
      showToast('error', '批量操作失败');
    }
  };

  const pendingTabs = [
    { key: 'all' as const, label: '全部', count: pendingItems.length },
    { key: 'Artwork' as const, label: '作品', count: pendingItems.filter((i) => i.targetType === 'Artwork').length },
    { key: 'Exhibition' as const, label: '展览', count: pendingItems.filter((i) => i.targetType === 'Exhibition').length },
  ];

  return (
    <main className="page-shell">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-6 py-6">
        <Link to="/gallery" className="font-display text-2xl">Atelier Index</Link>
        <nav className="flex gap-5 text-sm text-ink/70">
          <Link to="/gallery">画廊</Link>
          <Link to="/studio">工作台</Link>
          <Link to="/review" className="text-clay font-semibold">审核中心</Link>
        </nav>
      </header>

      <div className="mx-auto max-w-7xl px-6 pb-16">
        <div className="mb-8">
          <p className="text-sm uppercase tracking-[0.25em] text-clay">Admin console</p>
          <h1 className="mt-2 font-display text-5xl">内容审核中心</h1>
          <p className="mt-3 text-ink/60">对待审作品和展览进行审核，操作将实时影响内容公开状态，并保留完整审核记录。</p>
        </div>

        {stats && (
          <section className="grid gap-4 md:grid-cols-4">
            <StatCard label="待审核" value={stats.pending.toLocaleString()} accent="amber" />
            <StatCard label="需复审" value={stats.needsReview.toLocaleString()} accent="lapis" />
            <StatCard label="已通过" value={stats.approved.toLocaleString()} accent="moss" />
            <StatCard label="已驳回" value={stats.rejected.toLocaleString()} accent="clay" />
          </section>
        )}

        <Tab.Group>
          <Tab.List className="mt-10 flex gap-2 border-b border-ink/15">
            <Tab className={({ selected }) => `px-5 py-3 text-sm outline-none ${selected ? 'bg-ink text-rice' : 'text-ink/65 hover:text-ink'}`}>
              待审队列 {pendingItems.length > 0 && `(${pendingItems.length})`}
            </Tab>
            <Tab className={({ selected }) => `px-5 py-3 text-sm outline-none ${selected ? 'bg-ink text-rice' : 'text-ink/65 hover:text-ink'}`}>
              审核记录 {logs.length > 0 && `(${logs.length})`}
            </Tab>
          </Tab.List>

          <Tab.Panels className="mt-6">
            <Tab.Panel>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex gap-2">
                  {pendingTabs.map((tab) => (
                    <button
                      key={tab.key}
                      onClick={() => setFilterType(tab.key)}
                      className={`px-3 py-1.5 text-sm transition ${
                        filterType === tab.key ? 'bg-ink text-rice' : 'bg-ink/5 text-ink/70 hover:bg-ink/10'
                      }`}
                    >
                      {tab.label} <span className="ml-1 opacity-70">({tab.count})</span>
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-2 text-sm text-ink/60 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={filteredItems.length > 0 && selectedIds.size === filteredItems.length}
                      onChange={toggleSelectAll}
                      className="h-4 w-4 accent-clay"
                    />
                    全选
                  </label>
                  {selectedIds.size > 0 && (
                    <>
                      <input
                        value={batchComment}
                        onChange={(e) => setBatchComment(e.target.value)}
                        placeholder="批量审核意见（可选）"
                        className="w-48 border border-ink/20 bg-rice px-3 py-1.5 text-sm outline-none focus:border-clay"
                      />
                      <button
                        onClick={() => void handleBatchAction(ReviewResult.Flagged)}
                        className="border border-lapis px-3 py-1.5 text-xs font-semibold text-lapis hover:bg-lapis hover:text-rice"
                      >
                        批量标记 ({selectedIds.size})
                      </button>
                      <button
                        onClick={() => void handleBatchAction(ReviewResult.Rejected)}
                        className="border border-clay px-3 py-1.5 text-xs font-semibold text-clay hover:bg-clay hover:text-rice"
                      >
                        批量驳回 ({selectedIds.size})
                      </button>
                      <button
                        onClick={() => void handleBatchAction(ReviewResult.Approved)}
                        className="bg-moss px-3 py-1.5 text-xs font-semibold text-rice hover:opacity-90"
                      >
                        批量通过 ({selectedIds.size})
                      </button>
                    </>
                  )}
                </div>
              </div>

              {loading ? (
                <div className="py-20 text-center text-ink/50">加载中...</div>
              ) : filteredItems.length > 0 ? (
                <div className="space-y-3">
                  {filteredItems.map((item) => (
                    <PendingCard
                      key={item.id}
                      item={item}
                      selected={selectedIds.has(item.id)}
                      onSelect={() => toggleSelect(item.id)}
                      onAction={(it, res) => setActionModal({ item: it, defaultResult: res })}
                    />
                  ))}
                </div>
              ) : (
                <EmptyState title="暂无待审内容" description="所有提交的作品和展览均已审核完成。" />
              )}
            </Tab.Panel>

            <Tab.Panel>
              {loading ? (
                <div className="py-20 text-center text-ink/50">加载中...</div>
              ) : logs.length > 0 ? (
                <div className="overflow-x-auto border border-ink/15">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-ink/5 text-left">
                        <th className="px-4 py-3 font-semibold">时间</th>
                        <th className="px-4 py-3 font-semibold">类型</th>
                        <th className="px-4 py-3 font-semibold">内容</th>
                        <th className="px-4 py-3 font-semibold">审核人</th>
                        <th className="px-4 py-3 font-semibold">结果</th>
                        <th className="px-4 py-3 font-semibold">状态变更</th>
                        <th className="px-4 py-3 font-semibold">意见</th>
                      </tr>
                    </thead>
                    <tbody>
                      {logs.map((log) => (
                        <tr key={log.id} className="border-t border-ink/10">
                          <td className="px-4 py-3 text-ink/60 whitespace-nowrap">{formatDate(log.createdAt)}</td>
                          <td className="px-4 py-3"><TargetTypeBadge type={log.targetType} /></td>
                          <td className="px-4 py-3">
                            <Link
                              to={log.targetType === 'Artwork' ? `/artwork/${log.targetId}` : `/exhibition/${log.targetId}`}
                              className="font-semibold hover:text-clay"
                            >
                              {log.targetTitle}
                            </Link>
                          </td>
                          <td className="px-4 py-3 text-ink/70">{log.reviewerName ?? log.reviewerId}</td>
                          <td className="px-4 py-3"><ResultBadge result={log.result} /></td>
                          <td className="px-4 py-3 text-xs text-ink/60 whitespace-nowrap">
                            {reviewStatusLabel[log.previousStatus]} → {reviewStatusLabel[log.newStatus]}
                          </td>
                          <td className="px-4 py-3 text-ink/60 max-w-xs truncate" title={log.comment}>
                            {log.comment || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState title="暂无审核记录" description="执行审核操作后，记录将自动保存在此。" />
              )}
            </Tab.Panel>
          </Tab.Panels>
        </Tab.Group>
      </div>

      {actionModal && (
        <ActionModal
          item={actionModal.item}
          defaultResult={actionModal.defaultResult}
          onClose={() => setActionModal(null)}
          onConfirm={handleSingleAction}
        />
      )}

      {toast && (
        <div className={`fixed bottom-6 right-6 z-50 px-5 py-3 text-sm font-semibold shadow-lg ${toast.type === 'success' ? 'bg-moss text-rice' : 'bg-clay text-rice'}`}>
          {toast.message}
        </div>
      )}
    </main>
  );
}
