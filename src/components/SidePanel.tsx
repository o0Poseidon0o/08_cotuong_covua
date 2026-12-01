import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Flag,
  Lightbulb,
  ScrollText,
  Undo2,
} from 'lucide-react';
import { useAppStore } from '../store/appStore';
import { useGameStore } from '../store/gameStore';
import { useChessStore } from '../store/chessStore';
import { getPieceChar, getPieceNameVi, PIECE_META } from '../core/constants';
import { PIECE_VISUAL_REGISTRY } from '../scene/pieceRegistry';
import { CHESS_PIECE_META, getChessSymbol } from '../chess/constants';
import { CHESS_VISUAL_REGISTRY } from '../chessScene/chessPieceRegistry';
import { Piece } from '../core/types';
import { ChessPiece } from '../chess/types';

export const SidePanel: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);

  const activeGame = useAppStore((s) => s.activeGame);
  const xq = useGameStore();
  const ch = useChessStore();

  const isChess = activeGame === 'chess';
  const theme = isChess ? ch.theme : xq.theme;
  const isDark = theme === 'dark';

  const moveCount = isChess ? ch.moveHistory.length : xq.moveHistory.length;
  const logEndRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [moveCount, activeGame]);

  const selectedXqPiece = useMemo<Piece | null>(() => {
    if (isChess || !xq.selectedPieceId) return null;
    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 9; c++) {
        if (xq.board[r][c]?.id === xq.selectedPieceId) return xq.board[r][c];
      }
    }
    return null;
  }, [isChess, xq.board, xq.selectedPieceId]);

  const selectedChessPiece = useMemo<ChessPiece | null>(() => {
    if (!isChess || !ch.selectedPieceId) return null;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (ch.position.board[r][c]?.id === ch.selectedPieceId) return ch.position.board[r][c];
      }
    }
    return null;
  }, [isChess, ch.position.board, ch.selectedPieceId]);

  const pairedHistory = useMemo(() => {
    if (isChess) {
      const pairs: {
        round: number;
        first?: { short: string; full: string };
        second?: { short: string; full: string };
      }[] = [];
      for (let i = 0; i < ch.moveHistory.length; i += 2) {
        const m1 = ch.moveHistory[i];
        const m2 = ch.moveHistory[i + 1];
        pairs.push({
          round: i / 2 + 1,
          first: m1 ? { short: m1.san, full: m1.labelVi } : undefined,
          second: m2 ? { short: m2.san, full: m2.labelVi } : undefined,
        });
      }
      return pairs;
    }

    const pairs: {
      round: number;
      first?: { short: string; full: string };
      second?: { short: string; full: string };
    }[] = [];
    for (let i = 0; i < xq.moveHistory.length; i += 2) {
      const m1 = xq.moveHistory[i];
      const m2 = xq.moveHistory[i + 1];
      pairs.push({
        round: i / 2 + 1,
        first: m1
          ? {
              short: `${m1.notationShort}${m1.captured ? '×' : ''}${m1.givesCheck ? '+' : ''}`,
              full: m1.notation,
            }
          : undefined,
        second: m2
          ? {
              short: `${m2.notationShort}${m2.captured ? '×' : ''}${m2.givesCheck ? '+' : ''}`,
              full: m2.notation,
            }
          : undefined,
      });
    }
    return pairs;
  }, [isChess, ch.moveHistory, xq.moveHistory]);

  const cardCls = isDark
    ? 'bg-[#12131c]/82 border-amber-400/25 text-stone-100 shadow-black/50'
    : 'bg-[#fbf6ec]/88 border-amber-900/20 text-stone-800 shadow-amber-950/15';

  const canUndo = isChess ? ch.undoStack.length > 0 : xq.undoStack.length > 0;
  const isPlaying = isChess ? ch.status === 'playing' : xq.status === 'playing';
  const canHint = isChess
    ? ch.status === 'playing' &&
      !ch.aiThinking &&
      (ch.mode === 'local' || ch.position.turn === ch.playerSide)
    : xq.status === 'playing' &&
      !xq.aiThinking &&
      (xq.mode === 'local' || xq.turn === xq.playerSide);

  return (
    <aside className="pointer-events-none fixed bottom-3 right-3 top-20 z-20 flex items-start justify-end">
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
              onClick={isChess ? ch.undoMove : xq.undoMove}
              disabled={!canUndo}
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
              onClick={isChess ? ch.requestHint : xq.requestHint}
              disabled={!canHint}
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
              onClick={isChess ? ch.resignGame : xq.resignGame}
              disabled={!isPlaying}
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

          {/* Selected Piece Inspector */}
          {isChess && selectedChessPiece ? (
            <div
              className={`flex items-center gap-3 rounded-xl border p-2.5 ${
                isDark
                  ? 'border-indigo-400/30 bg-indigo-500/[0.08]'
                  : 'border-amber-800/20 bg-amber-900/[0.05]'
              }`}
            >
              <img
                src={CHESS_VISUAL_REGISTRY[selectedChessPiece.type].textureUrl}
                alt={selectedChessPiece.type}
                className="h-14 w-14 shrink-0 rounded-lg object-contain drop-shadow"
                style={{
                  filter:
                    selectedChessPiece.side === 'black'
                      ? 'brightness(0.45) contrast(1.35) hue-rotate(205deg) saturate(1.3)'
                      : 'brightness(1.12) sepia(0.14)',
                }}
              />
              <div className="min-w-0 leading-snug">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`text-base font-bold ${
                      selectedChessPiece.side === 'white' ? 'text-amber-300' : 'text-indigo-400'
                    }`}
                  >
                    {getChessSymbol(selectedChessPiece.type, selectedChessPiece.side)}
                  </span>
                  <span className="text-xs font-bold">
                    {CHESS_PIECE_META[selectedChessPiece.type].nameVi} (
                    {selectedChessPiece.side === 'white' ? 'Trắng' : 'Đen'})
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] opacity-75">
                  {CHESS_PIECE_META[selectedChessPiece.type].description}
                </p>
              </div>
            </div>
          ) : !isChess && selectedXqPiece ? (
            <div
              className={`flex items-center gap-3 rounded-xl border p-2.5 ${
                isDark
                  ? 'border-amber-500/30 bg-amber-500/[0.07]'
                  : 'border-amber-800/20 bg-amber-900/[0.05]'
              }`}
            >
              <img
                src={PIECE_VISUAL_REGISTRY[selectedXqPiece.type].textureUrl}
                alt={selectedXqPiece.type}
                className="h-14 w-14 shrink-0 rounded-lg object-contain drop-shadow"
                style={{
                  filter:
                    selectedXqPiece.side === 'black'
                      ? 'saturate(0.35) brightness(0.78) hue-rotate(175deg)'
                      : 'saturate(1.15)',
                }}
              />
              <div className="min-w-0 leading-snug">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`font-calligraphy text-base font-black ${
                      selectedXqPiece.side === 'red' ? 'text-red-500' : 'text-teal-400'
                    }`}
                  >
                    {getPieceChar(selectedXqPiece.type, selectedXqPiece.side)}
                  </span>
                  <span className="text-xs font-bold">
                    {getPieceNameVi(selectedXqPiece.type, selectedXqPiece.side)} (
                    {selectedXqPiece.side === 'red' ? 'Đỏ' : 'Đen'})
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] opacity-75">
                  {PIECE_META[selectedXqPiece.type].description}
                </p>
                {xq.blockedHints.length > 0 && (
                  <p className="mt-1 text-[10px] font-semibold text-orange-400">
                    Đang bị cản{' '}
                    {xq.blockedHints[0].reason === 'horse_leg' ? 'chân Mã' : 'mắt Tượng'} (ô cam)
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
              {isChess
                ? 'Chọn tượng đá để di chuyển. Hỗ trợ đủ Nhập thành (ô tím), Bắt Tốt qua đường & Phong cấp.'
                : 'Bấm chọn quân cờ trên sa bàn để xem nước đi hợp lệ. Kéo chuột để xoay góc nhìn 3D.'}
            </div>
          )}

          {/* Captured Pieces Tally */}
          {isChess ? (
            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-amber-300">
                  Trắng phá hủy ({ch.capturedBlack.length})
                </span>
                <div className="flex flex-wrap justify-end gap-1">
                  {ch.capturedBlack.slice(-8).map((p) => (
                    <span
                      key={p.id}
                      className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-indigo-400/50 bg-slate-900 text-xs text-indigo-300"
                    >
                      {getChessSymbol(p.type, p.side)}
                    </span>
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-semibold text-indigo-400">
                  Đen phá hủy ({ch.capturedWhite.length})
                </span>
                <div className="flex flex-wrap justify-end gap-1">
                  {ch.capturedWhite.slice(-8).map((p) => (
                    <span
                      key={p.id}
                      className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-amber-400/50 bg-stone-800 text-xs text-amber-200"
                    >
                      {getChessSymbol(p.type, p.side)}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-red-400">
                  Đỏ bắt được ({xq.capturedBlack.length})
                </span>
                <div className="flex flex-wrap justify-end gap-1">
                  {xq.capturedBlack.slice(-8).map((p) => (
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
                <span className="font-semibold text-teal-400">
                  Đen bắt được ({xq.capturedRed.length})
                </span>
                <div className="flex flex-wrap justify-end gap-1">
                  {xq.capturedRed.slice(-8).map((p) => (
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
          )}

          {/* Move History Log */}
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            <div className="mb-1.5 flex items-center justify-between text-xs font-semibold opacity-80">
              <span className="flex items-center gap-1.5">
                <ScrollText className="h-3.5 w-3.5 text-amber-500" />
                Biên bản ván đấu
              </span>
              <span className="text-[11px] opacity-65">{moveCount} nước</span>
            </div>
            <div
              className={`custom-scroll max-h-48 min-h-[96px] flex-1 overflow-y-auto rounded-xl border p-2 text-xs ${
                isDark ? 'border-white/10 bg-black/25' : 'border-amber-900/15 bg-white/50'
              }`}
            >
              {pairedHistory.length === 0 ? (
                <div className="py-6 text-center text-[11px] opacity-50">
                  {isChess ? 'Chưa có nước đi — Quân Trắng đi trước!' : 'Chưa có nước đi — Quân Đỏ đi trước!'}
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
                      <span
                        className={`truncate font-medium ${
                          isChess ? 'text-amber-300' : 'text-red-400'
                        }`}
                        title={row.first?.full}
                      >
                        {row.first?.short}
                      </span>
                      <span
                        className={`truncate font-medium ${
                          isChess ? 'text-indigo-300' : 'text-teal-400'
                        }`}
                        title={row.second?.full}
                      >
                        {row.second ? row.second.short : '…'}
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
