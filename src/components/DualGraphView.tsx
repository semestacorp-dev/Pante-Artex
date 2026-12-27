import { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import {
  CheckCircle2,
  Link2,
  Maximize2,
  Search,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  ASSET_GRAPH_EDGES,
  ASSET_GRAPH_NODES,
  TASK_GRAPH_EDGES,
  TASK_GRAPH_NODES,
} from '../data/seedData';
import { AssetGraphNode, Finding, TaskGraphNode } from '../types/artex';

interface DualGraphViewProps {
  selectedAssetId: string | null;
  findings: Finding[];
  darkMode: boolean;
  onSelectAsset: (assetId: string | null) => void;
  onVerifyFinding: (findingId: string) => void;
  onOpenFindings: () => void;
}

type UnifiedNodeKind = 'target' | 'service' | 'execution' | 'proof';

interface D3NodeDatum extends d3.SimulationNodeDatum {
  id: string;
  graph: 'asset' | 'task';
  label: string;
  sublabel: string;
  category: UnifiedNodeKind;
  statusTone: 'high' | 'medium' | 'proved' | 'blocked' | 'normal';
  anchorIds: string[];
  linkedFindingId?: string;
  homeX: number;
  homeY: number;
  assetRef?: AssetGraphNode;
  taskRef?: TaskGraphNode;
}

interface D3LinkDatum extends d3.SimulationLinkDatum<D3NodeDatum> {
  id: string;
  kind: 'asset' | 'task' | 'anchor';
  sourceId: string;
  targetId: string;
}

const WIDTH = 1220;
const HEIGHT = 520;

export function DualGraphView({
  selectedAssetId,
  findings,
  darkMode,
  onSelectAsset,
  onVerifyFinding,
  onOpenFindings,
}: DualGraphViewProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const zoomRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null);

  const [layoutMode, setLayoutMode] = useState<'layered' | 'force'>('layered');
  const [categoryFilter, setCategoryFilter] = useState<'all' | UnifiedNodeKind>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAllAnchors, setShowAllAnchors] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string>(
    selectedAssetId ?? 'ast-ep-invoice',
  );
  const [activeEvidenceIdx, setActiveEvidenceIdx] = useState(0);

  // Sync external asset jump into graph selection
  useEffect(() => {
    if (selectedAssetId) {
      setSelectedNodeId(selectedAssetId);
      setActiveEvidenceIdx(0);
    }
  }, [selectedAssetId]);

  const { nodesData, linksData, nodeById } = useMemo(() => {
    const assetNodes: D3NodeDatum[] = ASSET_GRAPH_NODES.map((n) => {
      const category: UnifiedNodeKind =
        n.kind === 'host' || n.kind === 'subdomain' ? 'target' : 'service';
      return {
        id: n.id,
        graph: 'asset',
        label: n.label,
        sublabel: `${n.kind}${n.riskLevel === 'high' ? ' · high risk' : ''}`,
        category,
        statusTone:
          n.riskLevel === 'high' ? 'high' : n.riskLevel === 'medium' ? 'medium' : 'normal',
        anchorIds: n.anchorTaskIds,
        linkedFindingId: n.linkedFindingId,
        homeX: n.x * 0.92 + 12,
        homeY: n.y + 42,
        x: n.x * 0.92 + 12,
        y: n.y + 42,
        assetRef: n,
      };
    });

    const taskNodes: D3NodeDatum[] = TASK_GRAPH_NODES.map((n) => {
      const category: UnifiedNodeKind =
        n.kind === 'prove_goal' ? 'proof' : 'execution';
      return {
        id: n.id,
        graph: 'task',
        label: n.label,
        sublabel: `${n.actor} · ${n.status}`,
        category,
        statusTone:
          n.status === 'proved'
            ? 'proved'
            : n.status === 'blocked'
              ? 'blocked'
              : 'normal',
        anchorIds: n.anchorAssetIds,
        linkedFindingId: n.linkedFindingId,
        homeX: n.x * 0.8 + 560,
        homeY: n.y + 42,
        x: n.x * 0.8 + 560,
        y: n.y + 42,
        taskRef: n,
      };
    });

    const allNodes = [...assetNodes, ...taskNodes];
    const map = new Map(allNodes.map((n) => [n.id, n]));

    const links: D3LinkDatum[] = [];
    ASSET_GRAPH_EDGES.forEach((e) => {
      links.push({
        id: e.id,
        kind: 'asset',
        source: e.from,
        target: e.to,
        sourceId: e.from,
        targetId: e.to,
      });
    });
    TASK_GRAPH_EDGES.forEach((e) => {
      links.push({
        id: e.id,
        kind: 'task',
        source: e.from,
        target: e.to,
        sourceId: e.from,
        targetId: e.to,
      });
    });

    // Cross-graph anchor links connecting Shared Asset <-> Exploration Graph
    const seenPairs = new Set<string>();
    assetNodes.forEach((a) => {
      a.anchorIds.forEach((tId) => {
        if (!map.has(tId)) return;
        const key = `${a.id}__${tId}`;
        if (seenPairs.has(key)) return;
        seenPairs.add(key);
        links.push({
          id: `anc-${key}`,
          kind: 'anchor',
          source: a.id,
          target: tId,
          sourceId: a.id,
          targetId: tId,
        });
      });
    });

    return { nodesData: allNodes, linksData: links, nodeById: map };
  }, []);

  const selectedNode = nodeById.get(selectedNodeId) ?? nodesData[0];
  const linkedFinding = useMemo(
    () =>
      selectedNode?.linkedFindingId
        ? findings.find((f) => f.id === selectedNode.linkedFindingId) ?? null
        : null,
    [findings, selectedNode],
  );

  // Connected set for highlighting
  const connectedIds = useMemo(() => {
    const set = new Set<string>();
    if (!selectedNode) return set;
    set.add(selectedNode.id);
    selectedNode.anchorIds.forEach((id) => set.add(id));
    linksData.forEach((l) => {
      if (l.kind !== 'anchor') {
        if (l.sourceId === selectedNode.id) set.add(l.targetId);
        if (l.targetId === selectedNode.id) set.add(l.sourceId);
      }
    });
    return set;
  }, [selectedNode, linksData]);

  // Render D3 interactive graph
  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    const palette = darkMode
      ? {
          gridDot: '#1E293B',
          zoneLabel: '#94A3B8',
          zoneDivider: '#1E293B',
          edgeIdle: '#334155',
          edgeActive: '#60A5FA',
          anchorIdle: '#1E293B',
          anchorActive: '#3B82F6',
          cardBg: '#111827',
          cardSelectedBg: '#172554',
          cardStroke: '#334155',
          cardSelectedStroke: '#60A5FA',
          cardHighlightStroke: '#3B82F6',
          textPrimary: '#F1F5F9',
          textMuted: '#94A3B8',
          highStroke: '#EF4444',
          mediumStroke: '#F59E0B',
          provedStroke: '#10B981',
          blockedStroke: '#F59E0B',
        }
      : {
          gridDot: '#CBD5E1',
          zoneLabel: '#64748B',
          zoneDivider: '#E2E8F0',
          edgeIdle: '#CBD5E1',
          edgeActive: '#1D4ED8',
          anchorIdle: '#E2E8F0',
          anchorActive: '#2563EB',
          cardBg: '#FFFFFF',
          cardSelectedBg: '#EFF6FF',
          cardStroke: '#CBD5E1',
          cardSelectedStroke: '#1D4ED8',
          cardHighlightStroke: '#3B82F6',
          textPrimary: '#0F172A',
          textMuted: '#64748B',
          highStroke: '#DC2626',
          mediumStroke: '#D97706',
          provedStroke: '#059669',
          blockedStroke: '#D97706',
        };

    const defs = svg.append('defs');
    const pattern = defs
      .append('pattern')
      .attr('id', 'd3-dot-grid')
      .attr('width', 24)
      .attr('height', 24)
      .attr('patternUnits', 'userSpaceOnUse');
    pattern
      .append('circle')
      .attr('cx', 1)
      .attr('cy', 1)
      .attr('r', 0.9)
      .attr('fill', palette.gridDot)
      .attr('opacity', 0.55);

    svg
      .append('rect')
      .attr('width', WIDTH)
      .attr('height', HEIGHT)
      .attr('fill', 'url(#d3-dot-grid)');

    const container = svg.append('g').attr('class', 'd3-viewport');

    // Zone labels & divider in layered mode
    if (layoutMode === 'layered') {
      container
        .append('line')
        .attr('x1', 562)
        .attr('y1', 20)
        .attr('x2', 562)
        .attr('y2', HEIGHT - 20)
        .attr('stroke', palette.zoneDivider)
        .attr('stroke-width', 1)
        .attr('stroke-dasharray', '4 4');

      container
        .append('text')
        .attr('x', 24)
        .attr('y', 28)
        .attr('fill', palette.zoneLabel)
        .attr('font-size', 11)
        .attr('font-weight', 600)
        .attr('font-family', 'Plus Jakarta Sans, sans-serif')
        .text('Shared Asset Graph (Targets & Services)');

      container
        .append('text')
        .attr('x', 584)
        .attr('y', 28)
        .attr('fill', palette.zoneLabel)
        .attr('font-size', 11)
        .attr('font-weight', 600)
        .attr('font-family', 'Plus Jakarta Sans, sans-serif')
        .text('Per-Task Exploration Graph (Intents, Workers & Proofs)');
    }

    // Clone mutable simulation copies
    const simNodes: D3NodeDatum[] = nodesData.map((n) => ({
      ...n,
      x: n.homeX,
      y: n.homeY,
    }));
    const simLinks: D3LinkDatum[] = linksData.map((l) => ({
      ...l,
      source: l.sourceId,
      target: l.targetId,
    }));

    const q = searchQuery.trim().toLowerCase();
    const matchesFilter = (n: D3NodeDatum) => {
      if (categoryFilter !== 'all' && n.category !== categoryFilter) return false;
      if (q) {
        return (
          n.label.toLowerCase().includes(q) ||
          n.sublabel.toLowerCase().includes(q) ||
          n.id.toLowerCase().includes(q)
        );
      }
      return true;
    };

    // Setup Zoom & Pan
    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.55, 2.2])
      .on('zoom', (event) => {
        container.attr('transform', event.transform.toString());
      });
    zoomRef.current = zoom;
    svg.call(zoom);

    const anchorLayer = container.append('g');
    const edgeLayer = container.append('g');
    const nodeLayer = container.append('g');

    const anchorLinks = simLinks.filter((l) => l.kind === 'anchor');
    const structuralLinks = simLinks.filter((l) => l.kind !== 'anchor');

    const anchorPathSel = anchorLayer
      .selectAll<SVGPathElement, D3LinkDatum>('path')
      .data(anchorLinks)
      .join('path')
      .attr('fill', 'none')
      .attr('stroke-dasharray', '5 4')
      .attr('stroke', (l) => {
        const active =
          l.sourceId === selectedNodeId || l.targetId === selectedNodeId;
        return active ? palette.anchorActive : palette.anchorIdle;
      })
      .attr('stroke-width', (l) =>
        l.sourceId === selectedNodeId || l.targetId === selectedNodeId ? 1.8 : 1,
      )
      .attr('opacity', (l) => {
        const active =
          l.sourceId === selectedNodeId || l.targetId === selectedNodeId;
        if (active) return 0.9;
        return showAllAnchors ? 0.5 : 0;
      });

    const edgePathSel = edgeLayer
      .selectAll<SVGPathElement, D3LinkDatum>('path')
      .data(structuralLinks)
      .join('path')
      .attr('fill', 'none')
      .attr('stroke', (l) => {
        const active =
          connectedIds.has(l.sourceId) && connectedIds.has(l.targetId);
        return active ? palette.edgeActive : palette.edgeIdle;
      })
      .attr('stroke-width', (l) =>
        connectedIds.has(l.sourceId) && connectedIds.has(l.targetId) ? 1.9 : 1.25,
      )
      .attr('opacity', 0.9);

    const nodeW = 128;
    const nodeH = 48;

    const nodeGroupSel = nodeLayer
      .selectAll<SVGGElement, D3NodeDatum>('g')
      .data(simNodes)
      .join('g')
      .style('cursor', 'pointer')
      .attr('opacity', (n) => (matchesFilter(n) ? 1 : 0.25))
      .on('click', (_event, d) => {
        setSelectedNodeId(d.id);
        setActiveEvidenceIdx(0);
        if (d.graph === 'asset') onSelectAsset(d.id);
        else onSelectAsset(null);
      });

    nodeGroupSel
      .append('rect')
      .attr('width', nodeW)
      .attr('height', nodeH)
      .attr('rx', 6)
      .attr('fill', (n) =>
        n.id === selectedNodeId ? palette.cardSelectedBg : palette.cardBg,
      )
      .attr('stroke', (n) => {
        if (n.id === selectedNodeId) return palette.cardSelectedStroke;
        if (connectedIds.has(n.id)) return palette.cardHighlightStroke;
        if (n.statusTone === 'high') return palette.highStroke;
        if (n.statusTone === 'proved') return palette.provedStroke;
        if (n.statusTone === 'blocked' || n.statusTone === 'medium')
          return palette.mediumStroke;
        return palette.cardStroke;
      })
      .attr('stroke-width', (n) => (n.id === selectedNodeId ? 2 : 1.25));

    // Top small category label
    nodeGroupSel
      .append('text')
      .attr('x', 9)
      .attr('y', 17)
      .attr('font-size', 9)
      .attr('font-family', 'DM Sans, sans-serif')
      .attr('font-weight', 500)
      .attr('fill', (n) => {
        if (n.statusTone === 'proved') return palette.provedStroke;
        if (n.statusTone === 'high') return palette.highStroke;
        if (n.statusTone === 'blocked') return palette.blockedStroke;
        return palette.textMuted;
      })
      .text((n) => (n.sublabel.length > 22 ? `${n.sublabel.slice(0, 21)}…` : n.sublabel));

    // Primary label
    nodeGroupSel
      .append('text')
      .attr('x', 9)
      .attr('y', 34)
      .attr('font-size', 10.2)
      .attr('font-family', 'IBM Plex Mono, monospace')
      .attr('font-weight', 500)
      .attr('fill', palette.textPrimary)
      .text((n) => (n.label.length > 18 ? `${n.label.slice(0, 17)}…` : n.label));

    // Evidence indicator glyph if linked to HTTP finding
    nodeGroupSel
      .filter((n) => Boolean(n.linkedFindingId))
      .append('circle')
      .attr('cx', nodeW - 10)
      .attr('cy', 13)
      .attr('r', 3.2)
      .attr('fill', palette.edgeActive);

    const resolveLinkPath = (l: D3LinkDatum) => {
      const s = l.source as D3NodeDatum;
      const t = l.target as D3NodeDatum;
      if (s.x == null || s.y == null || t.x == null || t.y == null) return '';
      if (l.kind === 'anchor') {
        const midX = (s.x + t.x) / 2;
        return `M ${s.x + nodeW / 2} ${s.y} C ${midX} ${s.y}, ${midX} ${t.y}, ${t.x - nodeW / 2} ${t.y}`;
      }
      const dx = t.x - s.x;
      const c1x = s.x + dx * 0.45;
      const c2x = t.x - dx * 0.45;
      return `M ${s.x} ${s.y} C ${c1x} ${s.y}, ${c2x} ${t.y}, ${t.x} ${t.y}`;
    };

    const drawPositions = () => {
      anchorPathSel.attr('d', resolveLinkPath);
      edgePathSel.attr('d', resolveLinkPath);
      nodeGroupSel.attr(
        'transform',
        (n) => `translate(${(n.x ?? 0) - nodeW / 2}, ${(n.y ?? 0) - nodeH / 2})`,
      );
    };

    // Always build simulation so node dragging works cleanly in both modes
    const simulation = d3
      .forceSimulation<D3NodeDatum>(simNodes)
      .force(
        'link',
        d3
          .forceLink<D3NodeDatum, D3LinkDatum>(structuralLinks)
          .id((d) => d.id)
          .distance(layoutMode === 'force' ? 145 : 120)
          .strength(layoutMode === 'force' ? 0.6 : 0),
      )
      .force(
        'charge',
        d3.forceManyBody().strength(layoutMode === 'force' ? -460 : 0),
      )
      .force(
        'collide',
        d3.forceCollide<D3NodeDatum>(layoutMode === 'force' ? 76 : 0),
      )
      .force(
        'x',
        d3
          .forceX<D3NodeDatum>((d) =>
            layoutMode === 'force'
              ? d.graph === 'asset'
                ? WIDTH * 0.28
                : WIDTH * 0.72
              : d.homeX,
          )
          .strength(layoutMode === 'force' ? 0.14 : 1),
      )
      .force(
        'y',
        d3
          .forceY<D3NodeDatum>((d) =>
            layoutMode === 'force' ? HEIGHT / 2 : d.homeY,
          )
          .strength(layoutMode === 'force' ? 0.08 : 1),
      )
      .on('tick', drawPositions);

    if (layoutMode === 'layered') {
      simulation.alpha(0).stop();
      drawPositions();
    }

    const drag = d3
      .drag<SVGGElement, D3NodeDatum>()
      .on('start', (event, d) => {
        if (layoutMode === 'force' && !event.active) {
          simulation.alphaTarget(0.25).restart();
        }
        d.fx = d.x;
        d.fy = d.y;
      })
      .on('drag', (event, d) => {
        d.fx = event.x;
        d.fy = event.y;
        d.x = event.x;
        d.y = event.y;
        drawPositions();
      })
      .on('end', (event, d) => {
        if (layoutMode === 'force') {
          if (!event.active) simulation.alphaTarget(0);
          d.fx = null;
          d.fy = null;
        }
      });

    nodeGroupSel.call(drag);

    return () => {
      simulation.stop();
    };
  }, [
    nodesData,
    linksData,
    selectedNodeId,
    connectedIds,
    layoutMode,
    categoryFilter,
    searchQuery,
    showAllAnchors,
    darkMode,
    onSelectAsset,
  ]);

  const handleZoom = (factor: number) => {
    if (!svgRef.current || !zoomRef.current) return;
    d3.select(svgRef.current)
      .transition()
      .duration(180)
      .call(zoomRef.current.scaleBy, factor);
  };

  const handleResetView = () => {
    if (!svgRef.current || !zoomRef.current) return;
    d3.select(svgRef.current)
      .transition()
      .duration(220)
      .call(zoomRef.current.transform, d3.zoomIdentity);
  };

  const activeEvidence =
    linkedFinding?.evidence[activeEvidenceIdx] ?? linkedFinding?.evidence[0] ?? null;

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Interactive Dual-Graph Tracking (D3.js)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Drag nodes, zoom/pan, and click any target, service, execution step, or proof to review linked anchors and HTTP evidence.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-48">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Find node..."
              aria-label="Search graph nodes"
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800/80 rounded-md border border-slate-200 dark:border-slate-700">
            {(
              [
                ['all', 'All'],
                ['target', 'Targets'],
                ['service', 'Services'],
                ['execution', 'Steps'],
                ['proof', 'Proofs'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setCategoryFilter(val)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  categoryFilter === val
                    ? 'bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800/80 rounded-md border border-slate-200 dark:border-slate-700">
            {(
              [
                ['layered', 'Layered'],
                ['force', 'Force'],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setLayoutMode(mode)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  layoutMode === mode
                    ? 'bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowAllAnchors((v) => !v)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
              showAllAnchors
                ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-300 dark:border-blue-800 text-blue-700 dark:text-blue-400'
                : 'bg-white dark:bg-[#111827] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {showAllAnchors ? 'Hide idle anchors' : 'Show all anchors'}
          </button>
        </div>
      </div>

      {/* Main D3 Interactive Canvas */}
      <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden relative">
        <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="font-mono tabular-nums">
              {nodesData.length} nodes · {linksData.filter((l) => l.kind !== 'anchor').length} edges · {linksData.filter((l) => l.kind === 'anchor').length} anchor links
            </span>
            <span>Blue corner mark = linked HTTP evidence</span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => handleZoom(1.22)}
              aria-label="Zoom in"
              className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => handleZoom(0.82)}
              aria-label="Zoom out"
              className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleResetView}
              aria-label="Reset zoom and pan"
              className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="bg-slate-50/70 dark:bg-[#0B0F17]/85 overflow-hidden">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            className="w-full h-[460px] block select-none cursor-grab active:cursor-grabbing"
            role="img"
            aria-label="Interactive D3 Dual-Graph Visualization"
          />
        </div>
      </section>

      {/* Deep-Dive Node Inspector & Embedded Evidence Review */}
      {selectedNode && (
        <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {selectedNode.graph === 'asset'
                    ? 'Shared Asset Graph'
                    : 'Per-Task Exploration Graph'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">{selectedNode.id}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-400 font-medium">
                  <Link2 className="h-3.5 w-3.5" />
                  {selectedNode.anchorIds.length} anchor{selectedNode.anchorIds.length === 1 ? '' : 's'}
                </span>
              </div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                {selectedNode.label}
              </h3>
            </div>

            <div className="flex flex-wrap gap-2">
              {selectedNode.anchorIds.map((anchorId) => {
                const target = nodeById.get(anchorId);
                if (!target) return null;
                return (
                  <button
                    key={anchorId}
                    type="button"
                    onClick={() => {
                      setSelectedNodeId(target.id);
                      setActiveEvidenceIdx(0);
                    }}
                    className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Jump to {target.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-6 space-y-5">
            {selectedNode.assetRef ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-5 text-xs">
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Discovered by</div>
                  <div className="mt-1 font-mono text-slate-900 dark:text-slate-100">
                    {selectedNode.assetRef.discoveredBy}
                  </div>
                </div>
                {Object.entries(selectedNode.assetRef.details).map(([k, v]) => (
                  <div key={k}>
                    <div className="text-slate-500 dark:text-slate-400">{k}</div>
                    <div className="mt-1 font-mono text-slate-900 dark:text-slate-100">
                      {v}
                    </div>
                  </div>
                ))}
              </div>
            ) : selectedNode.taskRef ? (
              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="md:col-span-2">
                    <div className="text-slate-500 dark:text-slate-400">
                      Planner / Worker Rationale
                    </div>
                    <p className="mt-1 text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                      {selectedNode.taskRef.rationale}
                    </p>
                  </div>
                  <div>
                    <div className="text-slate-500 dark:text-slate-400">Timestamp &amp; Actor</div>
                    <div className="mt-1 font-mono text-slate-900 dark:text-slate-100">
                      {selectedNode.taskRef.timestamp} · {selectedNode.taskRef.actor}
                    </div>
                  </div>
                </div>

                {selectedNode.taskRef.command && (
                  <div className="space-y-1.5">
                    <div className="text-slate-500 dark:text-slate-400">Executed command</div>
                    <pre className="p-3 rounded-md bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 font-mono text-[11px] text-slate-800 dark:text-slate-200 overflow-x-auto">
                      {selectedNode.taskRef.command}
                    </pre>
                  </div>
                )}

                {selectedNode.taskRef.outputExcerpt && (
                  <div className="space-y-1.5">
                    <div className="text-slate-500 dark:text-slate-400">
                      Recorded output excerpt
                    </div>
                    <pre className="p-3 rounded-md bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 font-mono text-[11px] text-slate-700 dark:text-slate-300 overflow-x-auto">
                      {selectedNode.taskRef.outputExcerpt}
                    </pre>
                  </div>
                )}
              </div>
            ) : null}

            {/* Embedded Evidence Review when linked to a finding */}
            {linkedFinding && activeEvidence && (
              <div className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono font-medium text-slate-900 dark:text-slate-100">
                        {linkedFinding.id}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize font-semibold text-amber-700 dark:text-amber-400">
                        {linkedFinding.severity} ({linkedFinding.cvss.toFixed(1)})
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{activeEvidence.capturedBy}</span>
                    </div>
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                      Evidence Review: {linkedFinding.title}
                    </h4>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {linkedFinding.evidence.length > 1 && (
                      <div className="flex items-center gap-1">
                        {linkedFinding.evidence.map((ev, idx) => (
                          <button
                            key={ev.id}
                            type="button"
                            onClick={() => setActiveEvidenceIdx(idx)}
                            className={`px-2 py-1 text-[11px] font-mono rounded cursor-pointer ${
                              idx === activeEvidenceIdx
                                ? 'bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-slate-100'
                                : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            Pair {idx + 1}
                          </button>
                        ))}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={onOpenFindings}
                      className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      Open in Findings
                    </button>

                    {linkedFinding.status !== 'verified' ? (
                      <button
                        type="button"
                        onClick={() => onVerifyFinding(linkedFinding.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-blue-700 hover:bg-blue-800 text-white cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Verify (prove_goal)
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Proved
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Captured Request
                    </div>
                    <pre className="p-3 rounded-md bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 font-mono text-[11px] leading-relaxed text-slate-800 dark:text-slate-200 overflow-x-auto">
                      {activeEvidence.requestRaw}
                    </pre>
                  </div>
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Captured Response
                    </div>
                    <pre className="p-3 rounded-md bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 font-mono text-[11px] leading-relaxed text-slate-800 dark:text-slate-200 overflow-x-auto">
                      {activeEvidence.responseRaw}
                    </pre>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
