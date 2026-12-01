import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Flag,
  Lightbulb,
  ScrollText,
  Undo2,
} from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import { getPieceChar, getPieceNameVi, PIECE_META } from '../core/constants';
import { PIECE_VISUAL_REGISTRY } from '../scene/pieceRegistry';
import { Piece } from '../core/types';

export const SidePanel: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);

  const theme = useGameStore((s) => s.theme);
  const board = useGameStore((s) => s.board);
  const selectedPieceId = useGameStore((s) => s.selectedPieceId);
  const blockedHints = useGameStore((s) => s.blockedHints);
  const moveHistory = useGameStore((s) => s.moveHistory);
  const capturedRed = useGameStore((s) => s.capturedRed);
  const capturedBlack = useGameStore((s) => s.capturedBlack);
  const undoStack = useGameStore((s) => s.undoStack);
  const status = useGameStore((s) => s.status);
  const aiThinking = useGameStore((s) => s.aiThinking);
  const mode = useGameStore((s) => s.mode);
  const turn = useGameStore((s) => s.turn);
  const playerSide = useGameStore((s) => s.playerSide);

  const undoMove = useGameStore((s) => s.undoMove);
  const requestHint = useGameStore((s) => s.requestHint);
  const resignGame = useGameStore((s) => s.resignGame);

  const logEndRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [moveHistory.length]);

  const selectedPiece = useMemo<Piece | null>(() => {
    if (!selectedPieceId) return null;
    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 9; c++) {
        if (board[r][c]?.id === selectedPieceId) return board[r][c];
      }
    }
    return null;
  }, [board, selectedPieceId]);

  const pairedHistory = useMemo(() => {
    const pairs: { round: number; red?: (typeof moveHistory)[number]; black?: (typeof moveHistory)[number] }[] = [];
    for (let i = 0; i < moveHistory.length; i += 2) {
      pairs.push({
        round: i / 2 + 1,
        red: moveHistory[i],
        black: moveHistory[i + 1],
      });
    }
    return pairs;
  }, [moveHistory]);

  const isDark = theme === 'dark';
  const cardCls = isDark
    ? 'bg-[#151218]/82 border-amber-500/25 text-stone-100 shadow-black/50'
    : 'bg-[#fbf6ec]/88 border-amber-900/20 text-stone-800 shadow-amber-950/15';

  const canAct =
    status === 'playing' && !aiThinking && (mode === 'local' || turn === playerSide);

  return (
    <aside className="pointer-events-none fixed bottom-3 right-3 top-20 z-20 flex items-start justify-end">
      {/* Collapse Toggle Tab */}
      <button
        onClick={() => setCollapsed((c) => !c)}
        title={collapsed ? 'Mở bảng chiến thuật' : 'Thu gọn bảng'}
        className={`pointer-events-auto mr-1.5 mt-3 rounded-xl border p-1.5 backdrop-blur-md shadow-lg transition hover:scale-105 ${cardCls}`}
      >
        {collapsed ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
      </button>

      {!collapsed && (
        <div
          className={`pointer-events-auto flex max-h-full w-64 sm:w-72 flex-col gap-3 rounded-2xl border p-3.5 backdrop-blur-md shadow-2xl ${cardCls}`}
        >
          {/* Quick Action Buttons */}
          <div className="grid grid-cols-3 gap-1.5">
            <button
              onClick={undoMove}
              disabled={undoStack.length === 0}
              className={`flex flex-col items-center justify-center gap-1 rounded-xl border py-2 text-[11px] font-medium transition disabled:opacity-35 ${
                isDark
                  ? 'border-amber-500/20 bg-white/5 hover:bg-amber-500/15'
                  : 'border-amber-900/15 bg-black/[0.03] hover:bg-amber-900/10'
              }`}
            >
              <Undo2 className="h-4 w-4 text-amber-500" />
              <span>Đi lại</span>
            </button>

            <button
              onClick={requestHint}
              disabled={!canAct}
              className={`flex flex-col items-center justify-center gap-1 rounded-xl border py-2 text-[11px] font-medium transition disabled:opacity-35 ${
                isDark
                  ? 'border-amber-500/20 bg-white/5 hover:bg-teal-500/15'
                  : 'border-amber-900/15 bg-black/[0.03] hover:bg-teal-700/10'
              }`}
            >
              <Lightbulb className="h-4 w-4 text-teal-400" />
              <span>Gợi ý</span>
            </button>

            <button
              onClick={resignGame}
              disabled={status !== 'playing'}
              className={`flex flex-col items-center justify-center gap-1 rounded-xl border py-2 text-[11px] font-medium transition disabled:opacity-35 ${
                isDark
                  ? 'border-amber-500/20 bg-white/5 hover:bg-red-500/20'
                  : 'border-amber-900/15 bg-black/[0.03] hover:bg-red-700/10'
              }`}
            >
              <Flag className="h-4 w-4 text-red-400" />
              <span>Xin thua</span>
            </button>
          </div>

          {/* Selected Piece Inspector Card */}
          {selectedPiece ? (
            <div
              className={`flex items-center gap-3 rounded-xl border p-2.5 ${
                isDark
                  ? 'border-amber-500/30 bg-amber-500/[0.07]'
                  : 'border-amber-800/20 bg-amber-900/[0.05]'
              }`}
            >
              <img
                src={PIECE_VISUAL_REGISTRY[selectedPiece.type].textureUrl}
                alt={selectedPiece.type}
                className="h-14 w-14 shrink-0 rounded-lg object-contain drop-shadow"
                style={{
                  filter:
                    selectedPiece.side === 'black'
                      ? 'saturate(0.35) brightness(0.78) hue-rotate(175deg)'
                      : 'saturate(1.15)',
                }}
              />
              <div className="min-w-0 leading-snug">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`font-calligraphy text-base font-black ${
                      selectedPiece.side === 'red' ? 'text-red-500' : 'text-teal-400'
                    }`}
                  >
                    {getPieceChar(selectedPiece.type, selectedPiece.side)}
                  </span>
                  <span className="text-xs font-bold">
                    {getPieceNameVi(selectedPiece.type, selectedPiece.side)} (
                    {selectedPiece.side === 'red' ? 'Đỏ' : 'Đen'})
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] opacity-75">
                  {PIECE_META[selectedPiece.type].description}
                </p>
                {blockedHints.length > 0 && (
                  <p className="mt-1 text-[10px] font-semibold text-orange-400">
                    Đang bị cản {blockedHints[0].reason === 'horse_leg' ? 'chân Mã' : 'mắt Tượng'} (ô cam)
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div
              className={`rounded-xl border px-3 py-2 text-[11px] opacity-75 ${
                isDark ? 'border-white/10 bg-white/[0.02]' : 'border-black/10 bg-black/[0.02]'
              }`}
            >
              Bấm chọn quân cờ trên sa bàn để xem nước đi hợp lệ. Kéo chuột để xoay góc nhìn 3D, lăn chuột để thu phóng.
            </div>
          )}

          {/* Captured Pieces Tally */}
          <div className="space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-red-400">Đỏ bắt được ({capturedBlack.length})</span>
              <div className="flex flex-wrap justify-end gap-1">
                {capturedBlack.slice(-8).map((p) => (
                  <span
                    key={p.id}
                    className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-teal-400/50 bg-slate-900 font-calligraphy text-[11px] text-teal-300"
                  >
                    {getPieceChar(p.type, p.side)}
                  </span>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-semibold text-teal-400">Đen bắt được ({capturedRed.length})</span>
              <div className="flex flex-wrap justify-end gap-1">
                {capturedRed.slice(-8).map((p) => (
                  <span
                    key={p.id}
                    className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-amber-500/50 bg-red-950 font-calligraphy text-[11px] text-red-300"
                  >
                    {getPieceChar(p.type, p.side)}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Move History Log (Biên bản cờ tướng) */}
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            <div className="mb-1.5 flex items-center justify-between text-xs font-semibold opacity-80">
              <span className="flex items-center gap-1.5">
                <ScrollText className="h-3.5 w-3.5 text-amber-500" />
                Biên bản ván đấu
              </span>
              <span className="text-[11px] opacity-65">{moveHistory.length} nước</span>
            </div>
            <div
              className={`custom-scroll max-h-48 min-h-[96px] flex-1 overflow-y-auto rounded-xl border p-2 text-xs ${
                isDark
                  ? 'border-white/10 bg-black/25'
                  : 'border-amber-900/15 bg-white/50'
              }`}
            >
              {pairedHistory.length === 0 ? (
                <div className="py-6 text-center text-[11px] opacity-50">
                  Chưa có nước đi nào — Đỏ đi trước!
                </div>
              ) : (
                <div className="space-y-1">
                  {pairedHistory.map((row) => (
                    <div
                      key={row.round}
                      className={`grid grid-cols-[24px_1fr_1fr] items-center gap-1 rounded px-1.5 py-0.5 ${
                        isDark ? 'odd:bg-white/[0.03]' : 'odd:bg-black/[0.03]'
                      }`}
                    >
                      <span className="text-[10px] opacity-45">{row.round}.</span>
                      <span className="truncate font-medium text-red-400" title={row.red?.notation}>
                        {row.red?.notationShort}
                        {row.red?.captured ? '×' : ''}
                        {row.red?.givesCheck ? '+' : ''}
                      </span>
                      <span
                        className="truncate font-medium text-teal-400"
                        title={row.black?.notation}
                      >
                        {row.black ? (
                          <>
                            {row.black.notationShort}
                            {row.black.captured ? '×' : ''}
                            {row.black.givesCheck ? '+' : ''}
                          </>
                        ) : (
                          '…'
                        )}
                      </span>
                    </div>
                  ))}
                  <div ref={logEndRef} />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};
