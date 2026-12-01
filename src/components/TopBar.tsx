import React from 'react';
import {
  Box,
  Camera,
  Film,
  Moon,
  Music,
  PlusCircle,
  RotateCw,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import { CameraPreset, Difficulty } from '../core/types';

const DIFF_LABELS: Record<Difficulty, string> = {
  easy: 'Nhập Môn',
  medium: 'Kỳ Thủ',
  hard: 'Cao Thủ',
  master: 'Đại Sư',
};

const CAM_OPTIONS: { id: CameraPreset; label: string }[] = [
  { id: 'tactical', label: 'Chiến thuật' },
  { id: 'low', label: 'Điện ảnh' },
  { id: 'topdown', label: 'Thượng đỉnh' },
];

export const TopBar: React.FC = () => {
  const theme = useGameStore((s) => s.theme);
  const turn = useGameStore((s) => s.turn);
  const mode = useGameStore((s) => s.mode);
  const difficulty = useGameStore((s) => s.difficulty);
  const status = useGameStore((s) => s.status);
  const inCheckSide = useGameStore((s) => s.inCheckSide);
  const aiThinking = useGameStore((s) => s.aiThinking);
  const cameraPreset = useGameStore((s) => s.cameraPreset);
  const actionCamEnabled = useGameStore((s) => s.actionCamEnabled);
  const soundEnabled = useGameStore((s) => s.soundEnabled);
  const bgmEnabled = useGameStore((s) => s.bgmEnabled);

  const toggleTheme = useGameStore((s) => s.toggleTheme);
  const setCameraPreset = useGameStore((s) => s.setCameraPreset);
  const toggleBoardFlip = useGameStore((s) => s.toggleBoardFlip);
  const setActionCamEnabled = useGameStore((s) => s.setActionCamEnabled);
  const toggleSound = useGameStore((s) => s.toggleSound);
  const toggleBgm = useGameStore((s) => s.toggleBgm);
  const setSetupModalOpen = useGameStore((s) => s.setSetupModalOpen);
  const setUpgradeModalOpen = useGameStore((s) => s.setUpgradeModalOpen);

  const isDark = theme === 'dark';
  const panelCls = isDark
    ? 'bg-[#151218]/80 border-amber-500/25 text-stone-100 shadow-black/50'
    : 'bg-[#fbf6ec]/85 border-amber-900/20 text-stone-800 shadow-amber-950/15';

  const btnBase = isDark
    ? 'hover:bg-amber-500/15 text-stone-200 border-amber-500/20'
    : 'hover:bg-amber-900/10 text-stone-700 border-amber-900/15';

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex flex-wrap items-center justify-between gap-2 p-3 sm:px-5 sm:py-3.5">
      {/* Left: Brand & Live Turn Pill */}
      <div className="pointer-events-auto flex items-center gap-2.5">
        <div
          className={`flex items-center gap-3 rounded-2xl border px-3.5 py-2 backdrop-blur-md shadow-lg ${panelCls}`}
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-red-700 font-calligraphy text-lg font-black text-amber-50 shadow-inner">
            將
          </div>
          <div className="leading-tight">
            <h1 className="font-display text-sm font-bold tracking-wide sm:text-base">
              Cờ Tướng 3D
            </h1>
            <p className={`text-[11px] ${isDark ? 'text-amber-300/75' : 'text-amber-900/70'}`}>
              {mode === 'pve' ? `Đấu Máy • ${DIFF_LABELS[difficulty]}` : '2 Người Cùng Máy'}
            </p>
          </div>
        </div>

        {/* Active Turn Indicator */}
        <div
          className={`flex items-center gap-2.5 rounded-2xl border px-3.5 py-2 backdrop-blur-md shadow-lg transition-all ${panelCls}`}
        >
          <span
            className={`h-3 w-3 rounded-full shadow-sm ${
              turn === 'red'
                ? 'bg-red-500 shadow-red-500/70 ring-2 ring-red-400/40'
                : 'bg-teal-400 shadow-teal-400/70 ring-2 ring-teal-300/40'
            } ${status === 'playing' ? 'animate-pulse' : ''}`}
          />
          <div className="leading-tight">
            <div className="flex items-center gap-1.5 text-xs font-semibold sm:text-sm">
              {status !== 'playing' ? (
                <span>Trận đấu kết thúc</span>
              ) : (
                <>
                  <span>Lượt: {turn === 'red' ? 'Đỏ (Hán)' : 'Đen (Sở)'}</span>
                  {inCheckSide === turn && (
                    <span className="rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                      CHIẾU!
                    </span>
                  )}
                </>
              )}
            </div>
            {aiThinking && (
              <div className="text-[11px] text-amber-400 animate-pulse">
                Quân sư AI đang suy tính...
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Right: Camera, Theme, Audio & New Game Controls */}
      <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 sm:gap-2">
        {/* Camera Presets */}
        <div
          className={`hidden md:flex items-center gap-1 rounded-xl border p-1 backdrop-blur-md shadow-lg ${panelCls}`}
        >
          <Camera className="ml-1.5 mr-1 h-3.5 w-3.5 opacity-60" />
          {CAM_OPTIONS.map((cam) => {
            const active = cameraPreset === cam.id;
            return (
              <button
                key={cam.id}
                onClick={() => setCameraPreset(cam.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  active
                    ? 'bg-amber-500 text-stone-950 font-semibold shadow-sm'
                    : isDark
                    ? 'text-stone-300 hover:bg-white/10'
                    : 'text-stone-700 hover:bg-black/5'
                }`}
              >
                {cam.label}
              </button>
            );
          })}
        </div>

        {/* Compact Icon Toolbar */}
        <div
          className={`flex items-center gap-1 rounded-xl border p-1 backdrop-blur-md shadow-lg ${panelCls}`}
        >
          {/* Mobile Camera Cycle */}
          <button
            onClick={() => {
              const order: CameraPreset[] = ['tactical', 'low', 'topdown'];
              const next = order[(order.indexOf(cameraPreset) + 1) % order.length];
              setCameraPreset(next);
            }}
            title="Đổi góc nhìn camera"
            className={`md:hidden rounded-lg border border-transparent p-2 transition ${btnBase}`}
          >
            <Camera className="h-4 w-4" />
          </button>

          <button
            onClick={toggleBoardFlip}
            title="Xoay bàn cờ 180°"
            className={`rounded-lg border border-transparent p-2 transition ${btnBase}`}
          >
            <RotateCw className="h-4 w-4" />
          </button>

          <button
            onClick={() => setActionCamEnabled(!actionCamEnabled)}
            title={actionCamEnabled ? 'Tắt Action-Cam khi ăn quân' : 'Bật Action-Cam khi ăn quân'}
            className={`rounded-lg border border-transparent p-2 transition ${
              actionCamEnabled
                ? 'bg-amber-500/20 text-amber-400'
                : btnBase
            }`}
          >
            <Film className="h-4 w-4" />
          </button>

          <button
            onClick={toggleTheme}
            title={isDark ? 'Chuyển sang Thư Phòng Sáng' : 'Chuyển sang Soái Phủ Đèn Lồng'}
            className={`flex items-center gap-1.5 rounded-lg border border-transparent px-2.5 py-1.5 text-xs font-medium transition ${btnBase}`}
          >
            {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-indigo-700" />}
            <span className="hidden lg:inline">{isDark ? 'Sáng' : 'Tối'}</span>
          </button>

          <button
            onClick={toggleSound}
            title={soundEnabled ? 'Tắt hiệu ứng âm thanh' : 'Bật hiệu ứng âm thanh'}
            className={`rounded-lg border border-transparent p-2 transition ${btnBase}`}
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 opacity-50" />}
          </button>

          <button
            onClick={toggleBgm}
            title={bgmEnabled ? 'Tắt nhạc nền cổ tranh' : 'Bật nhạc nền cổ tranh'}
            className={`rounded-lg border border-transparent p-2 transition ${
              bgmEnabled ? 'bg-amber-500/20 text-amber-400' : btnBase
            }`}
          >
            <Music className="h-4 w-4" />
          </button>

          <button
            onClick={() => setUpgradeModalOpen(true)}
            title="Nâng cấp mô hình 3D (Tripo3D .glb)"
            className={`rounded-lg border border-transparent p-2 transition ${btnBase}`}
          >
            <Box className="h-4 w-4" />
          </button>
        </div>

        {/* New Match Button */}
        <button
          onClick={() => setSetupModalOpen(true)}
          className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 px-3.5 py-2 text-xs font-bold text-stone-950 shadow-lg shadow-amber-900/30 transition hover:brightness-110 active:scale-95 sm:text-sm"
        >
          <PlusCircle className="h-4 w-4" />
          <span>Ván mới</span>
        </button>
      </div>
    </header>
  );
};
