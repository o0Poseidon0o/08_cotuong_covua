import React from 'react';
import { Box, CheckCircle2, Layers, X } from 'lucide-react';
import { useAppStore } from '../store/appStore';
import { useGameStore } from '../store/gameStore';
import { useChessStore } from '../store/chessStore';
import { PIECE_VISUAL_REGISTRY } from '../scene/pieceRegistry';
import { PIECE_META } from '../core/constants';
import { PieceType } from '../core/types';
import { CHESS_VISUAL_REGISTRY } from '../chessScene/chessPieceRegistry';
import { CHESS_PIECE_META } from '../chess/constants';
import { ChessPieceType } from '../chess/types';

const XQ_ORDER: PieceType[] = [
  'general',
  'advisor',
  'elephant',
  'horse',
  'chariot',
  'cannon',
  'soldier',
];

const CHESS_ORDER: ChessPieceType[] = ['king', 'queen', 'rook', 'bishop', 'knight', 'pawn'];

export const ModelUpgradeModal: React.FC = () => {
  const activeGame = useAppStore((s) => s.activeGame);
  const xq = useGameStore();
  const ch = useChessStore();

  const isChess = activeGame === 'chess';
  const open = isChess ? ch.upgradeModalOpen : xq.upgradeModalOpen;
  const theme = isChess ? ch.theme : xq.theme;
  const renderMode = isChess ? ch.pieceRenderMode : xq.pieceRenderMode;

  if (!open) return null;
  const isDark = theme === 'dark';

  const closeModal = () =>
    isChess ? ch.setUpgradeModalOpen(false) : xq.setUpgradeModalOpen(false);
  const setRenderMode = (m: '2.5d' | 'glb') =>
    isChess ? ch.setPieceRenderMode(m) : xq.setPieceRenderMode(m);

  const items = isChess
    ? CHESS_ORDER.map((type) => ({
        key: type,
        name: CHESS_PIECE_META[type].nameVi,
        textureUrl: CHESS_VISUAL_REGISTRY[type].textureUrl,
        glbUrl: CHESS_VISUAL_REGISTRY[type].glbUrl,
        glbReady: CHESS_VISUAL_REGISTRY[type].glbReady,
      }))
    : XQ_ORDER.map((type) => ({
        key: type,
        name: PIECE_META[type].nameVi,
        textureUrl: PIECE_VISUAL_REGISTRY[type].textureUrl,
        glbUrl: PIECE_VISUAL_REGISTRY[type].glbUrl,
        glbReady: PIECE_VISUAL_REGISTRY[type].glbReady,
      }));

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
      <div
        className={`relative w-full max-w-lg rounded-3xl border p-6 shadow-2xl ${
          isDark
            ? 'border-amber-500/30 bg-[#141520] text-stone-100'
            : 'border-amber-900/20 bg-[#fbf5e9] text-stone-900'
        }`}
      >
        <button
          onClick={closeModal}
          className="absolute right-4 top-4 rounded-full p-1.5 opacity-65 transition hover:bg-white/10 hover:opacity-100"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-2.5">
          <Box className="h-6 w-6 text-amber-500" />
          <h2 className="font-display text-lg font-bold">
            Đồ họa {isChess ? 'Cờ Vua Phù Thủy' : 'Cờ Tướng'}: 2.5D &amp; Tripo3D `.glb`
          </h2>
        </div>

        <p className="mt-2 text-xs leading-relaxed opacity-80">
          Hiện đang dùng <strong>Tượng 2.5D + Normal Map</strong> đặt trên đế 3D thật. Khi bạn xuất
          file 3D từ <strong>Tripo3D</strong>, chép các file `.glb` vào{' '}
          <code className="rounded bg-amber-500/15 px-1.5 py-0.5 text-amber-400">
            {isChess ? 'public/models/chess/' : 'public/models/'}
          </code>{' '}
          và bật <code className="rounded bg-amber-500/15 px-1.5 py-0.5 text-amber-400">glbReady: true</code>{' '}
          để nâng cấp sang 3D xoay 360°.
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button
            onClick={() => setRenderMode('2.5d')}
            className={`flex items-center gap-2 rounded-xl border p-3 text-left text-xs transition ${
              renderMode === '2.5d'
                ? 'border-amber-500 bg-amber-500/15 font-bold'
                : 'border-white/10 opacity-70 hover:opacity-100'
            }`}
          >
            <Layers className="h-4 w-4 text-amber-400" />
            <div>
              <div>2.5D Sculpted Statue</div>
              <div className="text-[10px] font-normal opacity-75">
                Đang sử dụng ({items.length}/{items.length} sẵn sàng)
              </div>
            </div>
          </button>

          <button
            onClick={() => setRenderMode('glb')}
            className={`flex items-center gap-2 rounded-xl border p-3 text-left text-xs transition ${
              renderMode === 'glb'
                ? 'border-teal-400 bg-teal-500/15 font-bold'
                : 'border-white/10 opacity-70 hover:opacity-100'
            }`}
          >
            <Box className="h-4 w-4 text-teal-400" />
            <div>
              <div>Tripo3D Full `.glb`</div>
              <div className="text-[10px] font-normal opacity-75">
                Tự fallback về 2.5D nếu chưa có file
              </div>
            </div>
          </button>
        </div>

        <div className="mt-4 space-y-1.5">
          {items.map((item) => (
            <div
              key={item.key}
              className={`flex items-center justify-between rounded-xl border px-3 py-1.5 text-xs ${
                isDark ? 'border-white/10 bg-white/[0.02]' : 'border-black/10 bg-black/[0.02]'
              }`}
            >
              <div className="flex items-center gap-2">
                <img
                  src={item.textureUrl}
                  alt={item.name}
                  className="h-7 w-7 rounded object-contain"
                />
                <span className="font-semibold">{item.name}</span>
                <span className="font-mono text-[10px] opacity-55">{item.glbUrl}</span>
              </div>
              <span className="flex items-center gap-1 text-[11px] font-medium text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {item.glbReady ? '3D GLB' : '2.5D Ready'}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
