import React, { useEffect, useState } from 'react';
import { RotateCcw, Trophy, Undo2 } from 'lucide-react';
import { useAppStore } from '../store/appStore';
import { useGameStore } from '../store/gameStore';
import { useChessStore } from '../store/chessStore';
import { EndReason } from '../core/types';

function getReasonText(reason: EndReason | undefined, isChess: boolean): string {
  if (!reason) return '';
  switch (reason) {
    case 'checkmate':
      return 'Chiếu bí tuyệt sát!';
    case 'stalemate':
      return isChess
        ? 'Hòa Pat — Đối phương không còn nước đi hợp lệ nhưng không bị chiếu.'
        : 'Đối phương hết nước đi hợp lệ (Cờ Tướng tính thua)!';
    case 'resign':
      return 'Đối phương đã nhận thua.';
    case 'draw_agreement':
      return 'Hai bên đồng ý hòa.';
    case 'draw_repetition':
      return 'Hòa cờ do lặp lại thế cờ 3 lần.';
    case 'draw_fifty_move':
      return isChess
        ? 'Hòa cờ theo luật 50 nước không đi Tốt hoặc ăn quân.'
        : 'Hòa cờ do 60 nước liên tiếp không ăn quân.';
    case 'draw_insufficient':
      return 'Hòa cờ do không đủ lực lượng chiếu bí.';
  }
}

export const BattleOverlay: React.FC = () => {
  const activeGame = useAppStore((s) => s.activeGame);
  const xq = useGameStore();
  const ch = useChessStore();

  const isChess = activeGame === 'chess';
  const banner = isChess ? ch.banner : xq.banner;
  const status = isChess ? ch.status : xq.status;
  const endReason = isChess ? ch.endReason : xq.endReason;
  const moveCount = isChess ? ch.moveHistory.length : xq.moveHistory.length;
  const theme = isChess ? ch.theme : xq.theme;

  const [dismissedEndModal, setDismissedEndModal] = useState(false);

  useEffect(() => {
    if (status === 'playing') setDismissedEndModal(false);
  }, [status, activeGame]);

  const isDark = theme === 'dark';

  const winTitle = (() => {
    if (status === 'draw') return 'Ván Cờ Hòa!';
    if (isChess) {
      return status === 'white_win'
        ? 'Quân Trắng (Bạch Ngọc) Thắng!'
        : 'Quân Đen (Hắc Diện Thạch) Thắng!';
    }
    return status === 'red_win'
      ? 'Quân Đỏ (Hán) Chiến Thắng!'
      : 'Quân Đen (Sở) Chiến Thắng!';
  })();

  return (
    <>
      {banner && (
        <div
          key={`${activeGame}-${banner.id}`}
          className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center"
        >
          <div className="animate-battle-splash flex flex-col items-center rounded-3xl px-10 py-5 text-center">
            <div
              className={`font-calligraphy text-4xl font-black tracking-[0.16em] drop-shadow-[0_6px_28px_rgba(0,0,0,0.85)] sm:text-6xl ${
                banner.tone === 'crimson'
                  ? 'bg-gradient-to-b from-amber-200 via-red-400 to-red-600 bg-clip-text text-transparent'
                  : banner.tone === 'jade'
                  ? 'bg-gradient-to-b from-indigo-100 via-cyan-300 to-teal-400 bg-clip-text text-transparent'
                  : 'bg-gradient-to-b from-amber-100 via-amber-300 to-amber-500 bg-clip-text text-transparent'
              }`}
            >
              {banner.title}
            </div>
            <div className="mt-1 rounded-full bg-black/60 px-4 py-1 text-xs font-semibold tracking-wider text-amber-100 backdrop-blur-sm sm:text-sm">
              {banner.subtitle}
            </div>
          </div>
        </div>
      )}

      {status !== 'playing' && !dismissedEndModal && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
          <div
            className={`w-full max-w-md rounded-3xl border p-6 text-center shadow-2xl ${
              isDark
                ? 'border-amber-500/35 bg-[#141520]/95 text-stone-100'
                : 'border-amber-900/20 bg-[#fbf5e9]/95 text-stone-900'
            }`}
          >
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-red-600 text-white shadow-lg">
              <Trophy className="h-7 w-7" />
            </div>

            <h2 className="mt-4 font-display text-2xl font-black tracking-wide">{winTitle}</h2>
            <p className="mt-1.5 text-sm opacity-80">{getReasonText(endReason, isChess)}</p>
            <p className="mt-1 text-xs opacity-60">Tổng số nước đi: {moveCount}</p>

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <button
                onClick={() => (isChess ? ch.startNewGame() : xq.startNewGame())}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-red-600 py-2.5 text-sm font-bold text-white shadow transition hover:brightness-110"
              >
                <RotateCcw className="h-4 w-4" />
                Chơi ván mới
              </button>
              <button
                onClick={() => (isChess ? ch.undoMove() : xq.undoMove())}
                className={`flex items-center justify-center gap-1.5 rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
                  isDark
                    ? 'border-white/15 hover:bg-white/10'
                    : 'border-black/15 hover:bg-black/5'
                }`}
              >
                <Undo2 className="h-4 w-4" />
                Đi lại
              </button>
            </div>
            <button
              onClick={() => setDismissedEndModal(true)}
              className="mt-3 text-xs opacity-60 underline hover:opacity-100"
            >
              Ẩn bảng để quan sát bàn cờ
            </button>
          </div>
        </div>
      )}
    </>
  );
};
