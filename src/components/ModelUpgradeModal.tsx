import React from 'react';
import { Box, CheckCircle2, Layers, X } from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import { PIECE_VISUAL_REGISTRY } from '../scene/pieceRegistry';
import { PIECE_META } from '../core/constants';
import { PieceType } from '../core/types';

const PIECE_ORDER: PieceType[] = [
  'general',
  'advisor',
  'elephant',
  'horse',
  'chariot',
  'cannon',
  'soldier',
];

export const ModelUpgradeModal: React.FC = () => {
  const open = useGameStore((s) => s.upgradeModalOpen);
  const theme = useGameStore((s) => s.theme);
  const renderMode = useGameStore((s) => s.pieceRenderMode);
  const setUpgradeModalOpen = useGameStore((s) => s.setUpgradeModalOpen);
  const setPieceRenderMode = useGameStore((s) => s.setPieceRenderMode);

  if (!open) return null;
  const isDark = theme === 'dark';

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
      <div
        className={`relative w-full max-w-lg rounded-3xl border p-6 shadow-2xl ${
          isDark
            ? 'border-amber-500/30 bg-[#17131a] text-stone-100'
            : 'border-amber-900/20 bg-[#fbf5e9] text-stone-900'
        }`}
      >
        <button
          onClick={() => setUpgradeModalOpen(false)}
          className="absolute right-4 top-4 rounded-full p-1.5 opacity-65 transition hover:bg-white/10 hover:opacity-100"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-2.5">
          <Box className="h-6 w-6 text-amber-500" />
          <h2 className="font-display text-lg font-bold">
            Kiến trúc Đồ họa: 2.5D Hiện tại &amp; Tripo3D `.glb`
          </h2>
        </div>

        <p className="mt-2 text-xs leading-relaxed opacity-80">
          Hiện game đang dựng <strong>Tượng 2.5D trên Đế Đồng 3D thật</strong> kèm bản đồ pháp
          tuyến (Normal Map) chiếu sáng động. Khi bạn dùng <strong>Tripo3D</strong> chuyển 7 ảnh
          thành mô hình 3D thật, chỉ cần thả các file `.glb` vào thư mục{' '}
          <code className="rounded bg-amber-500/15 px-1.5 py-0.5 text-amber-400">
            public/models/
          </code>{' '}
          và bật <code className="rounded bg-amber-500/15 px-1.5 py-0.5 text-amber-400">glbReady: true</code>{' '}
          trong <code>src/scene/pieceRegistry.ts</code>.
        </p>

        {/* Render Mode Switcher */}
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button
            onClick={() => setPieceRenderMode('2.5d')}
            className={`flex items-center gap-2 rounded-xl border p-3 text-left text-xs transition ${
              renderMode === '2.5d'
                ? 'border-amber-500 bg-amber-500/15 font-bold'
                : 'border-white/10 opacity-70 hover:opacity-100'
            }`}
          >
            <Layers className="h-4 w-4 text-amber-400" />
            <div>
              <div>2.5D Sculpted Statue</div>
              <div className="text-[10px] font-normal opacity-75">Đang sử dụng (7/7 sẵn sàng)</div>
            </div>
          </button>

          <button
            onClick={() => setPieceRenderMode('glb')}
            className={`flex items-center gap-2 rounded-xl border p-3 text-left text-xs transition ${
              renderMode === 'glb'
                ? 'border-teal-400 bg-teal-500/15 font-bold'
                : 'border-white/10 opacity-70 hover:opacity-100'
            }`}
          >
            <Box className="h-4 w-4 text-teal-400" />
            <div>
              <div>Tripo3D Full `.glb`</div>
              <div className="text-[10px] font-normal opacity-75">Tự fallback về 2.5D nếu chưa có file</div>
            </div>
          </button>
        </div>

        {/* Asset Slot Checklist */}
        <div className="mt-4 space-y-1.5">
          {PIECE_ORDER.map((type) => {
            const cfg = PIECE_VISUAL_REGISTRY[type];
            return (
              <div
                key={type}
                className={`flex items-center justify-between rounded-xl border px-3 py-1.5 text-xs ${
                  isDark ? 'border-white/10 bg-white/[0.02]' : 'border-black/10 bg-black/[0.02]'
                }`}
              >
                <div className="flex items-center gap-2">
                  <img
                    src={cfg.textureUrl}
                    alt={type}
                    className="h-7 w-7 rounded object-contain"
                  />
                  <span className="font-semibold">{PIECE_META[type].nameVi}</span>
                  <span className="font-mono text-[10px] opacity-55">{cfg.glbUrl}</span>
                </div>
                <span className="flex items-center gap-1 text-[11px] font-medium text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {cfg.glbReady ? '3D GLB' : '2.5D Ready'}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
