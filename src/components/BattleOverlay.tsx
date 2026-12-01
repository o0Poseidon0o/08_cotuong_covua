import React, { useEffect, useState } from 'react';
import { RotateCcw, Trophy, Undo2 } from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import { EndReason } from '../core/types';

const END_REASON_VI: Record<EndReason, string> = {
  checkmate: 'Chiếu bí tuyệt sát!',
  stalemate: 'Đối phương hết nước đi hợp lệ (Cờ Tướng tính thua)!',
  resign: 'Đối phương đã nhận thua.',
  draw_agreement: 'Hai bên đồng ý hòa.',
  draw_repetition: 'Hòa cờ do lặp lại thế cờ 3 lần.',
  draw_fifty_move: 'Hòa cờ do 60 nước liên tiếp không ăn quân.',
  draw_insufficient: 'Hòa cờ do không đủ quân tấn công chiếu bí.',
};

export const BattleOverlay: React.FC = () => {
  const banner = useGameStore((s) => s.banner);
  const status = useGameStore((s) => s.status);
  const endReason = useGameStore((s) => s.endReason);
  const moveHistory = useGameStore((s) => s.moveHistory);
  const theme = useGameStore((s) => s.theme);
  const startNewGame = useGameStore((s) => s.startNewGame);
  const undoMove = useGameStore((s) => s.undoMove);

  const [dismissedEndModal, setDismissedEndModal] = useState(false);

  useEffect(() => {
    if (status === 'playing') {
      setDismissedEndModal(false);
    }
  }, [status]);

  const isDark = theme === 'dark';

  return (
    <>
      {/* Transient Dramatic Calligraphy Battle Splash (CHIẾU TƯỚNG! / QUÁ HÀ! / CHIẾU BÍ!) */}
      {banner && (
        <div
          key={banner.id}
          className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center"
        >
          <div className="animate-battle-splash flex flex-col items-center rounded-3xl px-10 py-5 text-center">
            <div
              className={`font-calligraphy text-4xl font-black tracking-[0.16em] drop-shadow-[0_6px_28px_rgba(0,0,0,0.85)] sm:text-6xl ${
                banner.tone === 'crimson'
                  ? 'bg-gradient-to-b from-amber-200 via-red-400 to-red-600 bg-clip-text text-transparent'
                  : banner.tone === 'jade'
                  ? 'bg-gradient-to-b from-cyan-100 via-teal-300 to-emerald-500 bg-clip-text text-transparent'
                  : 'bg-gradient-to-b from-amber-100 via-amber-300 to-amber-500 bg-clip-text text-transparent'
              }`}
            >
              {banner.title}
            </div>
            <div className="mt-1 rounded-full bg-black/55 px-4 py-1 text-xs font-semibold tracking-wider text-amber-100 backdrop-blur-sm sm:text-sm">
              {banner.subtitle}
            </div>
          </div>
        </div>
      )}

      {/* End-of-Game Victory / Draw Modal */}
      {status !== 'playing' && !dismissedEndModal && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
          <div
            className={`w-full max-w-md rounded-3xl border p-6 text-center shadow-2xl ${
              isDark
                ? 'border-amber-500/35 bg-[#17131a]/95 text-stone-100'
                : 'border-amber-900/20 bg-[#fbf5e9]/95 text-stone-900'
            }`}
          >
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-red-600 text-white shadow-lg">
              <Trophy className="h-7 w-7" />
            </div>

            <h2 className="mt-4 font-display text-2xl font-black tracking-wide">
              {status === 'red_win'
                ? 'Quân Đỏ (Hán) Chiến Thắng!'
                : status === 'black_win'
                ? 'Quân Đen (Sở) Chiến Thắng!'
                : 'Ván Cờ Hòa!'}
            </h2>
            <p className="mt-1.5 text-sm opacity-80">
              {endReason ? END_REASON_VI[endReason] : ''}
            </p>
            <p className="mt-1 text-xs opacity-60">Tổng số nước đi: {moveHistory.length}</p>

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <button
                onClick={() => startNewGame()}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-red-600 py-2.5 text-sm font-bold text-white shadow transition hover:brightness-110"
              >
                <RotateCcw className="h-4 w-4" />
                Chơi ván mới
              </button>
              <button
                onClick={undoMove}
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
