import React, { useEffect, useState } from 'react';
import { Bot, Globe, Play, Users, X } from 'lucide-react';
import { useAppStore } from '../store/appStore';
import { useGameStore } from '../store/gameStore';
import { useChessStore } from '../store/chessStore';
import { Difficulty, GameMode } from '../core/types';

const DIFFICULTIES: { id: Difficulty; title: string; desc: string }[] = [
  { id: 'easy', title: 'Nhập Môn', desc: 'Nhẹ nhàng, phù hợp làm quen' },
  { id: 'medium', title: 'Kỳ Thủ', desc: 'Cân bằng, có sách khai cuộc' },
  { id: 'hard', title: 'Cao Thủ', desc: 'Tính sâu, phản đòn sắc bén' },
  { id: 'master', title: 'Đại Sư', desc: 'Suy tính tối đa, thách thức cao' },
];

export const SetupModal: React.FC = () => {
  const activeGame = useAppStore((s) => s.activeGame);
  const xq = useGameStore();
  const ch = useChessStore();

  const isChess = activeGame === 'chess';
  const open = isChess ? ch.setupModalOpen : xq.setupModalOpen;
  const theme = isChess ? ch.theme : xq.theme;

  const [mode, setMode] = useState<GameMode>(isChess ? ch.mode : xq.mode);
  const [sideChoice, setSideChoice] = useState<'first' | 'second'>(
    isChess
      ? ch.playerSide === 'white'
        ? 'first'
        : 'second'
      : xq.playerSide === 'red'
      ? 'first'
      : 'second'
  );
  const [difficulty, setDifficulty] = useState<Difficulty>(
    isChess ? ch.difficulty : xq.difficulty
  );
  const [autoFlipLocal, setAutoFlipLocal] = useState<boolean>(
    isChess ? ch.autoFlipLocal : xq.autoFlipLocal
  );

  useEffect(() => {
    if (!open) return;
    setMode(isChess ? ch.mode : xq.mode);
    setDifficulty(isChess ? ch.difficulty : xq.difficulty);
    setAutoFlipLocal(isChess ? ch.autoFlipLocal : xq.autoFlipLocal);
    setSideChoice(
      isChess
        ? ch.playerSide === 'white'
          ? 'first'
          : 'second'
        : xq.playerSide === 'red'
        ? 'first'
        : 'second'
    );
  }, [open, isChess, ch.mode, ch.difficulty, ch.autoFlipLocal, ch.playerSide, xq.mode, xq.difficulty, xq.autoFlipLocal, xq.playerSide]);

  if (!open) return null;

  const isDark = theme === 'dark';
  const closeModal = () =>
    isChess ? ch.setSetupModalOpen(false) : xq.setSetupModalOpen(false);

  const handleStart = () => {
    if (isChess) {
      ch.startNewGame({
        mode,
        playerSide: sideChoice === 'first' ? 'white' : 'black',
        difficulty,
        autoFlipLocal,
      });
    } else {
      xq.startNewGame({
        mode,
        playerSide: sideChoice === 'first' ? 'red' : 'black',
        difficulty,
        autoFlipLocal,
      });
    }
  };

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

        <h2 className="font-display text-xl font-bold">
          {isChess ? 'Ván Cờ Vua Phù Thủy Mới' : 'Thiết lập Ván Cờ Tướng Mới'}
        </h2>
        <p className="mt-1 text-xs opacity-70">
          Chọn chế độ chơi, cấp độ AI và phe xuất quân trên bàn cờ 3D.
        </p>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <button
            onClick={() => setMode('pve')}
            className={`flex flex-col items-start gap-1.5 rounded-2xl border p-3.5 text-left transition ${
              mode === 'pve'
                ? 'border-amber-500 bg-amber-500/15 ring-1 ring-amber-500/50'
                : isDark
                ? 'border-white/10 bg-white/[0.03] hover:bg-white/[0.06]'
                : 'border-black/10 bg-black/[0.03] hover:bg-black/[0.06]'
            }`}
          >
            <Bot className="h-5 w-5 text-amber-500" />
            <div className="text-sm font-bold">Đánh với Máy (AI)</div>
            <div className="text-[11px] opacity-70">4 cấp độ chạy Web Worker mượt 60fps</div>
          </button>

          <button
            onClick={() => setMode('local')}
            className={`flex flex-col items-start gap-1.5 rounded-2xl border p-3.5 text-left transition ${
              mode === 'local'
                ? 'border-amber-500 bg-amber-500/15 ring-1 ring-amber-500/50'
                : isDark
                ? 'border-white/10 bg-white/[0.03] hover:bg-white/[0.06]'
                : 'border-black/10 bg-black/[0.03] hover:bg-black/[0.06]'
            }`}
          >
            <Users className="h-5 w-5 text-teal-400" />
            <div className="text-sm font-bold">2 Người cùng máy</div>
            <div className="text-[11px] opacity-70">Đánh luân phiên, hỗ trợ tự xoay bàn</div>
          </button>
        </div>

        <div
          className={`mt-3 flex items-center gap-2 rounded-xl border px-3 py-2 text-[11px] ${
            isDark
              ? 'border-white/10 bg-white/[0.02] text-stone-400'
              : 'border-black/10 bg-black/[0.03] text-stone-600'
          }`}
        >
          <Globe className="h-3.5 w-3.5 shrink-0 text-amber-500" />
          <span>
            <strong>PvP Online (Mã phòng WebSocket):</strong> Cả 2 lõi luật đã tách sẵn cho Giai đoạn 2.
          </span>
        </div>

        {mode === 'pve' ? (
          <>
            <div className="mt-5">
              <label className="text-xs font-semibold uppercase tracking-wider opacity-70">
                Cấp độ AI
              </label>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {DIFFICULTIES.map((d) => (
                  <button
                    key={d.id}
                    onClick={() => setDifficulty(d.id)}
                    className={`rounded-xl border px-3 py-2 text-left transition ${
                      difficulty === d.id
                        ? 'border-amber-500 bg-amber-500/15'
                        : isDark
                        ? 'border-white/10 hover:bg-white/5'
                        : 'border-black/10 hover:bg-black/5'
                    }`}
                  >
                    <div className="text-xs font-bold">{d.title}</div>
                    <div className="text-[11px] opacity-65">{d.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4">
              <label className="text-xs font-semibold uppercase tracking-wider opacity-70">
                Chọn Phe
              </label>
              <div className="mt-2 grid grid-cols-2 gap-2.5">
                <button
                  onClick={() => setSideChoice('first')}
                  className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-bold transition ${
                    sideChoice === 'first'
                      ? isChess
                        ? 'border-amber-400 bg-amber-400/20 text-amber-300'
                        : 'border-red-500 bg-red-600/20 text-red-400'
                      : isDark
                      ? 'border-white/10 hover:bg-white/5'
                      : 'border-black/10 hover:bg-black/5'
                  }`}
                >
                  <span className="font-calligraphy text-lg">{isChess ? '♔' : '帥'}</span>
                  <span>{isChess ? 'Trắng (Đi trước)' : 'Quân Đỏ (Đi trước)'}</span>
                </button>
                <button
                  onClick={() => setSideChoice('second')}
                  className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-bold transition ${
                    sideChoice === 'second'
                      ? isChess
                        ? 'border-indigo-400 bg-indigo-500/20 text-indigo-300'
                        : 'border-teal-400 bg-teal-500/20 text-teal-300'
                      : isDark
                      ? 'border-white/10 hover:bg-white/5'
                      : 'border-black/10 hover:bg-black/5'
                  }`}
                >
                  <span className="font-calligraphy text-lg">{isChess ? '♚' : '將'}</span>
                  <span>{isChess ? 'Đen (Đi sau)' : 'Quân Đen (Đi sau)'}</span>
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="mt-5">
            <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-amber-500/25 p-3.5">
              <div>
                <div className="text-sm font-semibold">Tự xoay bàn cờ 180° sau mỗi lượt</div>
                <div className="text-xs opacity-65">
                  Camera tự động chuyển về góc nhìn của người đang đến lượt
                </div>
              </div>
              <input
                type="checkbox"
                checked={autoFlipLocal}
                onChange={(e) => setAutoFlipLocal(e.target.checked)}
                className="h-4 w-4 accent-amber-500"
              />
            </label>
          </div>
        )}

        <button
          onClick={handleStart}
          className={`mt-6 flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-bold text-white shadow-lg transition hover:brightness-110 active:scale-[0.99] ${
            isChess
              ? 'bg-gradient-to-r from-indigo-600 via-purple-600 to-amber-500'
              : 'bg-gradient-to-r from-amber-500 to-red-600'
          }`}
        >
          <Play className="h-4 w-4 fill-current" />
          <span>Khởi Chiến Ngay</span>
        </button>
      </div>
    </div>
  );
};
