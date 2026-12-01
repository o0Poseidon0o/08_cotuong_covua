import React from 'react';
import { Sparkles, X } from 'lucide-react';
import { useChessStore } from '../store/chessStore';
import { CHESS_VISUAL_REGISTRY } from '../chessScene/chessPieceRegistry';
import { CHESS_PIECE_META } from '../chess/constants';
import { PromotionType } from '../chess/types';

const PROMO_CHOICES: PromotionType[] = ['queen', 'rook', 'bishop', 'knight'];

export const PromotionModal: React.FC = () => {
  const pending = useChessStore((s) => s.pendingPromotionMoves);
  const theme = useChessStore((s) => s.theme);
  const choosePromotion = useChessStore((s) => s.choosePromotion);
  const cancelPromotion = useChessStore((s) => s.cancelPromotion);

  if (!pending || pending.length === 0) return null;
  const side = pending[0].side;
  const isDark = theme === 'dark';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div
        className={`relative w-full max-w-md rounded-3xl border p-6 text-center shadow-2xl ${
          isDark
            ? 'border-amber-400/35 bg-[#121420] text-stone-100'
            : 'border-amber-900/20 bg-[#fbf5e9] text-stone-900'
        }`}
      >
        <button
          onClick={cancelPromotion}
          className="absolute right-4 top-4 rounded-full p-1.5 opacity-60 transition hover:bg-white/10 hover:opacity-100"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-indigo-600 text-white shadow-lg">
          <Sparkles className="h-5 w-5" />
        </div>
        <h2 className="mt-3 font-display text-lg font-bold">Phép Biến Hình — Phong Cấp Tốt</h2>
        <p className="mt-1 text-xs opacity-70">
          Chọn pho tượng mà quân Tốt của bạn sẽ biến hình thành:
        </p>

        <div className="mt-5 grid grid-cols-2 gap-3">
          {PROMO_CHOICES.map((type) => {
            const cfg = CHESS_VISUAL_REGISTRY[type];
            const meta = CHESS_PIECE_META[type];
            return (
              <button
                key={type}
                onClick={() => choosePromotion(type)}
                className={`group flex flex-col items-center gap-2 rounded-2xl border p-3 transition hover:scale-[1.03] ${
                  isDark
                    ? 'border-amber-400/25 bg-white/[0.04] hover:border-amber-400 hover:bg-amber-400/15'
                    : 'border-amber-900/20 bg-black/[0.03] hover:border-amber-700 hover:bg-amber-900/10'
                }`}
              >
                <img
                  src={cfg.textureUrl}
                  alt={meta.nameVi}
                  className="h-20 w-20 object-contain drop-shadow-md transition group-hover:-translate-y-1"
                  style={{
                    filter:
                      side === 'black'
                        ? 'brightness(0.42) contrast(1.35) hue-rotate(205deg) saturate(1.4)'
                        : 'brightness(1.12) sepia(0.14)',
                  }}
                />
                <div className="text-sm font-bold">
                  {side === 'white' ? meta.symbolWhite : meta.symbolBlack} {meta.nameVi}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
