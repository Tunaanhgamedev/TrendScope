import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Background,
  Connection,
  Controls,
  Edge,
  Handle,
  MarkerType,
  Node,
  NodeProps,
  Position,
  ReactFlow,
  useEdgesState,
  useNodesState,
} from '@xyflow/react';
import {
  ArrowRight,
  GitFork,
  Plus,
  ScatterChart,
  Sparkles,
  X,
} from 'lucide-react';
import { api, NicheItem } from '../services/api';
import { MARKET_META, useAppContext } from '../context/AppContext';
import { FeasibilityScatterChart } from '../charts/FeasibilityCharts';

const SOURCE_LABELS: Record<string, string> = {
  trends_csv: 'Trends CSV',
  manual: 'Thủ công',
  demo_seed: 'Gợi ý biên tập',
  ai_suggested: 'AI gợi ý',
};

const NicheFlowNode: React.FC<NodeProps> = ({ data }) => {
  const d = data as any;
  const isRoot = d.isMarketRoot;
  const isDomain = d.level === 1;

  return (
    <div
      onClick={() => d.onSelect && d.onSelect()}
      className={`min-w-[168px] max-w-[230px] cursor-pointer rounded-xl border px-3.5 py-2.5 shadow-md transition-all ${
        isRoot
          ? 'border-line bg-elevated text-content'
          : isDomain
          ? 'border-primary bg-primary text-white shadow-primary/20'
          : d.selectedNode
          ? 'border-primary bg-card ring-2 ring-primary/30 text-content'
          : 'border-line bg-card text-content hover:border-primary/50'
      }`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!h-2 !w-2 !border-0 !bg-primary"
      />
      <div className="flex items-center justify-between gap-2">
        <span
          className={`text-[10px] font-semibold uppercase tracking-wider ${
            isDomain ? 'text-white/80' : 'text-content-muted'
          }`}
        >
          {d.badge}
        </span>
        {d.feasibilityTotal > 0 && !isRoot && (
          <span
            className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
              isDomain ? 'bg-white/20 text-white' : 'bg-emerald-500/15 text-positive'
            }`}
          >
            {Math.round(d.feasibilityTotal)}đ
          </span>
        )}
      </div>
      <p className="mt-0.5 truncate text-xs font-bold">{d.label}</p>
      {d.keywordCount > 0 && (
        <p
          className={`mt-0.5 text-[10px] ${
            isDomain ? 'text-white/85' : 'text-content-muted'
          }`}
        >
          {d.keywordCount} từ khóa liên kết
        </p>
      )}
      <Handle
        type="source"
        position={Position.Right}
        className="!h-2 !w-2 !border-0 !bg-primary"
      />
    </div>
  );
};

const NODE_TYPES = { nicheNode: NicheFlowNode };

export const NicheExplorerPage: React.FC = () => {
  const { market, dataMode, dataVersion, bumpDataVersion } = useAppContext();
  const [domains, setDomains] = useState<{ id: number; name: string; slug: string }[]>([]);
  const [activeDomain, setActiveDomain] = useState<string>('tech');
  const [rawNodes, setRawNodes] = useState<NicheItem[]>([]);
  const [rawEdges, setRawEdges] = useState<
    { id: number; source: number; target: number; relation_type: string }[]
  >([]);
  const [viewMode, setViewMode] = useState<'tree' | 'matrix'>('tree');
  const [matrixItems, setMatrixItems] = useState<any[]>([]);
  const [selectedNiche, setSelectedNiche] = useState<NicheItem | null>(null);

  // Create Niche Modal state (PDF p.11 Step 3)
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newChildName, setNewChildName] = useState('');
  const [newParentId, setNewParentId] = useState<number | ''>('');
  const [newKeywordsCsv, setNewKeywordsCsv] = useState('');
  const [newDesc, setNewDesc] = useState('');

  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);

  const navigate = useNavigate();

  useEffect(() => {
    if (!createOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCreateOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [createOpen]);

  useEffect(() => {
    api
      .getNicheTree(market, activeDomain)
      .then((res) => {
        setDomains(res.domains || []);
        setRawNodes(res.nodes || []);
        setRawEdges(res.edges || []);
      })
      .catch(() => undefined);

    api
      .getFeasibilityMatrix(market, dataMode)
      .then((res) => setMatrixItems(res.items || []))
      .catch(() => undefined);
  }, [market, activeDomain, dataMode, dataVersion]);

  // Layout left-to-right tree cleanly like PDF p.11: Market Root -> Domain -> Sub-niches -> Leaf Topics
  useEffect(() => {
    const byLevel: Record<number, NicheItem[]> = {};
    rawNodes.forEach((n) => {
      byLevel[n.level] = byLevel[n.level] || [];
      byLevel[n.level].push(n);
    });

    const marketRootNode: Node = {
      id: 'market-root',
      type: 'nicheNode',
      position: { x: 20, y: 180 },
      data: {
        label: MARKET_META[market].name,
        badge: 'Thị trường',
        isMarketRoot: true,
        keywordCount: 0,
        feasibilityTotal: 0,
      },
    };

    const flowNodes: Node[] = [marketRootNode];
    Object.keys(byLevel)
      .map(Number)
      .sort((a, b) => a - b)
      .forEach((lvl) => {
        const list = byLevel[lvl];
        list.forEach((n, idx) => {
          const x = 250 * lvl;
          const y = 70 + idx * 105;
          flowNodes.push({
            id: String(n.id),
            type: 'nicheNode',
            position: { x, y },
            data: {
              label: n.name,
              level: n.level,
              badge: `${n.level_label} · ${SOURCE_LABELS[n.source_type] || n.source_type}`,
              keywordCount: n.keywords.length,
              feasibilityTotal: n.feasibility_total,
              selectedNode: selectedNiche?.id === n.id,
              onSelect: () => setSelectedNiche(n),
            },
          });
        });
      });

    const domainRoots = rawNodes.filter((n) => n.level === 1);
    const rootEdges: Edge[] = domainRoots.map((d) => ({
      id: `root-${d.id}`,
      source: 'market-root',
      target: String(d.id),
      type: 'smoothstep',
      style: { stroke: '#8B7CFF', strokeWidth: 2 },
      markerEnd: { type: MarkerType.ArrowClosed, color: '#8B7CFF' },
    }));

    const hierarchyEdges: Edge[] = rawEdges.map((e) => ({
      id: `e-${e.id}`,
      source: String(e.source),
      target: String(e.target),
      type: 'smoothstep',
      animated: e.relation_type === 'cross_link',
      style: {
        stroke: e.relation_type === 'cross_link' ? '#34D399' : '#8B7CFF',
        strokeWidth: 1.8,
        strokeDasharray: e.relation_type === 'cross_link' ? '5 4' : undefined,
      },
      markerEnd: {
        type: MarkerType.ArrowClosed,
        color: e.relation_type === 'cross_link' ? '#34D399' : '#8B7CFF',
      },
    }));

    setNodes(flowNodes);
    setEdges([...rootEdges, ...hierarchyEdges]);
  }, [rawNodes, rawEdges, market, selectedNiche, setNodes, setEdges]);

  const handleConnect = useCallback(
    async (connection: Connection) => {
      if (!connection.source || !connection.target) return;
      if (connection.source === 'market-root' || connection.target === 'market-root') return;
      await api.createNicheEdge(Number(connection.source), Number(connection.target), 'hierarchy');
      bumpDataVersion();
    },
    [bumpDataVersion]
  );

  const leafKeywords = useMemo(() => {
    const map = new Map<number, { keyword_id: number; keyword: string }>();
    rawNodes.forEach((n) => {
      n.keywords.forEach((k) => {
        if (!map.has(k.keyword_id)) {
          map.set(k.keyword_id, { keyword_id: k.keyword_id, keyword: k.keyword });
        }
      });
    });
    return Array.from(map.values()).slice(0, 10);
  }, [rawNodes]);

  const handleCreateNiche = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const created = await api.createNiche({
      name: newName.trim(),
      description: newDesc.trim(),
      market_code: market,
      parent_niche_id: newParentId === '' ? null : Number(newParentId),
      child_name: newChildName.trim(),
      keywords_csv: newKeywordsCsv,
      level: newParentId === '' ? 1 : 3,
    });
    setNewName('');
    setNewChildName('');
    setNewKeywordsCsv('');
    setNewDesc('');
    setCreateOpen(false);
    bumpDataVersion();
    navigate(`/niches/${created.id}`);
  };

  return (
    <div className="space-y-5">
      {/* Header (PDF p.11) */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-content">Bản đồ ngách</h1>
          <p className="mt-0.5 text-xs text-content-muted">
            8 nhánh đầu là gợi ý khởi đầu. Chọn một nhánh để đi sâu từ lĩnh vực rộng đến cụm từ tìm
            video cụ thể
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="inline-flex rounded-xl border border-line bg-card p-1">
            <button
              type="button"
              onClick={() => setViewMode('tree')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                viewMode === 'tree' ? 'bg-primary text-white' : 'text-content-muted hover:text-content'
              }`}
            >
              <GitFork className="h-3.5 w-3.5" /> Sơ đồ cây
            </button>
            <button
              type="button"
              onClick={() => setViewMode('matrix')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                viewMode === 'matrix'
                  ? 'bg-primary text-white'
                  : 'text-content-muted hover:text-content'
              }`}
            >
              <ScatterChart className="h-3.5 w-3.5" /> Ma trận 4 góc
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              const firstDomain = rawNodes.find((n) => n.level === 1);
              setNewParentId(selectedNiche?.id ?? firstDomain?.id ?? '');
              setCreateOpen(true);
            }}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary-hover"
          >
            <Plus className="h-3.5 w-3.5" />
            Tạo ngách
          </button>
        </div>
      </div>

      {/* 8 Domain Filter Pills (PDF p.11) */}
      <div className="flex flex-wrap items-center gap-2">
        {domains.map((dom) => (
          <button
            key={dom.slug}
            type="button"
            onClick={() => {
              setActiveDomain(dom.slug);
              setSelectedNiche(null);
            }}
            className={`cursor-pointer rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              activeDomain === dom.slug
                ? 'border-primary bg-primary text-white'
                : 'border-line bg-card text-content-muted hover:border-primary/40 hover:text-content'
            }`}
          >
            {dom.name}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setActiveDomain('all')}
          className={`cursor-pointer rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
            activeDomain === 'all'
              ? 'border-primary bg-primary text-white'
              : 'border-line bg-card text-content-muted hover:border-primary/40 hover:text-content'
          }`}
        >
          Toàn bộ cây
        </button>
      </div>

      {viewMode === 'tree' ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Interactive React Flow Canvas */}
          <section className="overflow-hidden rounded-2xl border border-line bg-card lg:col-span-9">
            <div className="flex items-center justify-between border-b border-line px-4 py-2.5 text-xs">
              <span className="font-semibold text-content">
                Sơ đồ phân cấp tương tác · Kéo điểm nối để tạo liên kết ngách
              </span>
              <span className="text-[11px] text-content-muted">
                Nhấn vào nút bất kỳ để xem nhanh hoặc mở hồ sơ ngách
              </span>
            </div>

            <div className="h-[470px] w-full bg-app/50">
              <ReactFlow
                nodes={nodes}
                edges={edges}
                nodeTypes={NODE_TYPES}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                onConnect={handleConnect}
                fitView
                fitViewOptions={{ padding: 0.22 }}
              >
                <Background gap={22} size={1} color="#334155" />
                <Controls showInteractive={false} />
              </ReactFlow>
            </div>

            {/* Bottom Quick Keyword Chips (PDF p.11) */}
            {leafKeywords.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 border-t border-line bg-elevated/40 px-4 py-3">
                <span className="text-[11px] font-medium text-content-muted">Từ khóa nhánh này:</span>
                {leafKeywords.map((kw) => (
                  <button
                    key={kw.keyword_id}
                    type="button"
                    onClick={() => navigate(`/keywords/${kw.keyword_id}`)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line bg-card px-2.5 py-1 text-xs font-medium text-content hover:border-primary/50 hover:text-primary"
                  >
                    {kw.keyword} <ArrowRight className="h-3 w-3" />
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Right Accessible Inspector & Outline Panel */}
          <aside className="flex flex-col justify-between rounded-2xl border border-line bg-card p-4 lg:col-span-3">
            {selectedNiche ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="rounded-md bg-primary/15 px-2 py-0.5 text-[11px] font-semibold text-primary">
                    Cấp {selectedNiche.level} · {selectedNiche.level_label}
                  </span>
                  <span className="text-[11px] text-content-muted">
                    {SOURCE_LABELS[selectedNiche.source_type] || selectedNiche.source_type}
                  </span>
                </div>
                <h2 className="text-base font-bold text-content">{selectedNiche.name}</h2>
                <p className="text-xs leading-relaxed text-content-muted">
                  {selectedNiche.description || 'Chưa có mô tả chi tiết cho nhánh này.'}
                </p>

                <div className="rounded-xl bg-elevated p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-content-muted">Khả năng sản xuất</span>
                    <strong className="text-positive">
                      {selectedNiche.feasibility_total > 0
                        ? `${selectedNiche.feasibility_total}/100`
                        : 'Chưa chấm'}
                    </strong>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between">
                    <span className="text-content-muted">Từ khóa đã gắn</span>
                    <strong className="text-content">{selectedNiche.keywords.length}</strong>
                  </div>
                </div>

                {selectedNiche.keywords.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-[11px] font-semibold text-content-muted">Từ khóa tiêu biểu</p>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedNiche.keywords.map((k) => (
                        <button
                          key={`${k.keyword_id}-${k.market_code}`}
                          type="button"
                          onClick={() => navigate(`/keywords/${k.keyword_id}`)}
                          className="cursor-pointer rounded-lg border border-line bg-elevated px-2 py-1 text-[11px] text-content hover:border-primary/40"
                        >
                          {k.keyword} ({k.market_code})
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-2 pt-2">
                  <button
                    type="button"
                    onClick={() => navigate(`/niches/${selectedNiche.id}`)}
                    className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-primary py-2 text-xs font-semibold text-white hover:bg-primary-hover"
                  >
                    Mở hồ sơ ngách <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      navigate(
                        `/videos?q=${encodeURIComponent(
                          selectedNiche.keywords[0]?.keyword || selectedNiche.name
                        )}`
                      )
                    }
                    className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-line bg-elevated py-2 text-xs font-semibold text-content hover:border-primary/40"
                  >
                    Tìm video YouTube
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <h2 className="text-sm font-semibold text-content">Danh sách nhánh nhanh</h2>
                <p className="text-[11px] text-content-muted">
                  Hỗ trợ duyệt nhanh bằng bàn phím hoặc mở thẳng từng ngách con:
                </p>
                <div className="max-h-[360px] space-y-1.5 overflow-y-auto pr-1">
                  {rawNodes.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => navigate(`/niches/${n.id}`)}
                      className="flex w-full cursor-pointer items-center justify-between rounded-lg border border-line bg-elevated/60 px-2.5 py-2 text-left text-xs hover:border-primary/40"
                      style={{ paddingLeft: `${Math.min(n.level * 10, 44)}px` }}
                    >
                      <span className="truncate font-medium text-content">{n.name}</span>
                      <ArrowRight className="h-3 w-3 shrink-0 text-content-muted" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-4 rounded-xl border border-primary/25 bg-primary/5 p-3 text-[11px] text-content-muted">
              <p className="flex items-center gap-1 font-semibold text-primary">
                <Sparkles className="h-3.5 w-3.5" /> Gợi ý tách ý định xem
              </p>
              <p className="mt-1">
                Tách riêng cụm từ hướng dẫn cách làm với cụm từ kể chuyện giải trí để chọn đúng
                nhóm kênh tham chiếu.
              </p>
            </div>
          </aside>
        </div>
      ) : (
        /* 4-Quadrant Search Attraction x Feasibility Scatter Matrix (PLAN.md §7.4 & §21) */
        <section className="rounded-2xl border border-line bg-card p-5 space-y-5">
          <div>
            <h2 className="text-base font-bold text-content">
              Ma trận Quyết định Chọn Ngách (Sức hút tìm kiếm × Khả năng tự sản xuất)
            </h2>
            <p className="text-xs text-content-muted">
              Góc trên bên phải (≥ 50 ở cả hai trục) là nhóm <strong>Ưu tiên thử nghiệm</strong>. Bấm
              vào một điểm hoặc một dòng để mở ngách.
            </p>
          </div>

          <FeasibilityScatterChart
            items={matrixItems}
            onSelectNiche={(id) => navigate(`/niches/${id}`)}
          />

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-line text-[11px] font-semibold uppercase text-content-muted">
                  <th className="py-2.5 pr-4">Ngách</th>
                  <th className="py-2.5 pr-4">Cấp độ</th>
                  <th className="py-2.5 pr-4">Sức hút tìm kiếm</th>
                  <th className="py-2.5 pr-4">Khả năng sản xuất</th>
                  <th className="py-2.5 pr-4">Phân nhóm chiến lược</th>
                  <th className="py-2.5 text-right">Hành động</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60">
                {matrixItems.map((it) => (
                  <tr key={it.niche_id} className="hover:bg-elevated/60">
                    <td className="py-3 pr-4 font-semibold text-content">{it.name}</td>
                    <td className="py-3 pr-4 text-content-muted">{it.level_label}</td>
                    <td className="py-3 pr-4 font-semibold text-content">
                      {it.search_attraction ?? '—'}
                    </td>
                    <td className="py-3 pr-4 font-semibold text-positive">
                      {it.feasibility_total ? `${it.feasibility_total}/100` : '—'}
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          it.quadrant.code === 'test_first'
                            ? 'bg-emerald-500/15 text-positive'
                            : it.quadrant.code === 'need_resources'
                            ? 'bg-amber-500/15 text-warning'
                            : 'bg-elevated text-content-muted'
                        }`}
                      >
                        {it.quadrant.label}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => navigate(`/niches/${it.niche_id}?tab=feasibility`)}
                        className="cursor-pointer font-semibold text-primary hover:underline"
                      >
                        Chấm điểm / Mở →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Create Niche Modal (PDF p.11 Step 3) */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleCreateNiche}
            className="w-full max-w-md rounded-2xl border border-line bg-card p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h2 className="text-base font-bold text-content">Tạo ngách nghiên cứu riêng</h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="cursor-pointer rounded-lg p-1 text-content-muted hover:bg-elevated"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-content">Nhánh cha (tùy chọn)</label>
              <select
                value={newParentId}
                onChange={(e) =>
                  setNewParentId(e.target.value === '' ? '' : Number(e.target.value))
                }
                className="mt-1 w-full rounded-xl border border-line bg-elevated px-3 py-2 text-xs text-content"
              >
                <option value="">-- Tạo ở cấp Lĩnh vực gốc --</option>
                {rawNodes.map((n) => (
                  <option key={n.id} value={n.id}>
                    [{n.level_label}] {n.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-content">Tên ngách *</label>
              <input
                required
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Ví dụ: Phim ngắn Mèo AI không lời"
                className="mt-1 w-full rounded-xl border border-line bg-elevated px-3 py-2 text-xs text-content focus:border-primary focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-content">
                Nhánh con đi kèm (tùy chọn)
              </label>
              <input
                type="text"
                value={newChildName}
                onChange={(e) => setNewChildName(e.target.value)}
                placeholder="Ví dụ: Chuyện giải cứu mèo mùa đông"
                className="mt-1 w-full rounded-xl border border-line bg-elevated px-3 py-2 text-xs text-content focus:border-primary focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-content">
                Danh sách từ khóa (cách nhau bằng dấu phẩy)
              </label>
              <input
                type="text"
                value={newKeywordsCsv}
                onChange={(e) => setNewKeywordsCsv(e.target.value)}
                placeholder="AI Cat Story, kitten rescue animation, chuyện mèo AI"
                className="mt-1 w-full rounded-xl border border-line bg-elevated px-3 py-2 text-xs text-content focus:border-primary focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-content">Mô tả / Ý định xem</label>
              <textarea
                rows={2}
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Ghi rõ đối tượng khán giả và định dạng dự kiến..."
                className="mt-1 w-full rounded-xl border border-line bg-elevated px-3 py-2 text-xs text-content focus:border-primary focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="cursor-pointer rounded-xl border border-line bg-elevated px-4 py-2 text-xs font-medium text-content"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="cursor-pointer rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary-hover"
              >
                Tạo ngách
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
