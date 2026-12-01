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
import { useAppStore } from '../store/appStore';
import { useGameStore } from '../store/gameStore';
import { useChessStore } from '../store/chessStore';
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
  const activeGame = useAppStore((s) => s.activeGame);
  const setActiveGame = useAppStore((s) => s.setActiveGame);

  const xq = useGameStore();
  const ch = useChessStore();

  const isChess = activeGame === 'chess';
  const theme = isChess ? ch.theme : xq.theme;
  const mode = isChess ? ch.mode : xq.mode;
  const difficulty = isChess ? ch.difficulty : xq.difficulty;
  const status = isChess ? ch.status : xq.status;
  const aiThinking = isChess ? ch.aiThinking : xq.aiThinking;
  const cameraPreset = isChess ? ch.cameraPreset : xq.cameraPreset;
  const actionCamEnabled = isChess ? ch.actionCamEnabled : xq.actionCamEnabled;

  // Shared audio flags live in gameStore (synced with soundEngine)
  const soundEnabled = xq.soundEnabled;
  const bgmEnabled = xq.bgmEnabled;

  const isDark = theme === 'dark';
  const panelCls = isDark
    ? 'bg-[#12131c]/82 border-amber-400/25 text-stone-100 shadow-black/50'
    : 'bg-[#fbf6ec]/88 border-amber-900/20 text-stone-800 shadow-amber-950/15';

  const btnBase = isDark
    ? 'hover:bg-amber-500/15 text-stone-200 border-amber-500/20'
    : 'hover:bg-amber-900/10 text-stone-700 border-amber-900/15';

  const toggleTheme = () => {
    xq.toggleTheme();
    ch.toggleTheme();
  };

  const setCameraPreset = (preset: CameraPreset) => {
    if (isChess) ch.setCameraPreset(preset);
    else xq.setCameraPreset(preset);
  };

  const toggleFlip = () => {
    if (isChess) ch.toggleBoardFlip();
    else xq.toggleBoardFlip();
  };

  const toggleActionCam = () => {
    if (isChess) ch.setActionCamEnabled(!ch.actionCamEnabled);
    else xq.setActionCamEnabled(!xq.actionCamEnabled);
  };

  const openSetup = () => {
    if (isChess) ch.setSetupModalOpen(true);
    else xq.setSetupModalOpen(true);
  };

  const openUpgrade = () => {
    if (isChess) ch.setUpgradeModalOpen(true);
    else xq.setUpgradeModalOpen(true);
  };

  const turnDotColor = isChess
    ? ch.position.turn === 'white'
      ? 'bg-amber-200 shadow-amber-300/80 ring-2 ring-amber-400/40'
      : 'bg-indigo-400 shadow-indigo-400/80 ring-2 ring-indigo-300/40'
    : xq.turn === 'red'
    ? 'bg-red-500 shadow-red-500/70 ring-2 ring-red-400/40'
    : 'bg-teal-400 shadow-teal-400/70 ring-2 ring-teal-300/40';

  const turnLabel = isChess
    ? ch.position.turn === 'white'
      ? 'Trắng (Bạch Ngọc)'
      : 'Đen (Hắc Diện Thạch)'
    : xq.turn === 'red'
    ? 'Đỏ (Hán)'
    : 'Đen (Sở)';

  const isCurrentInCheck = isChess
    ? ch.inCheckSide === ch.position.turn
    : xq.inCheckSide === xq.turn;

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex flex-wrap items-center justify-between gap-2 p-3 sm:px-5 sm:py-3.5">
      {/* Left: Game Switcher + Active Turn Pill */}
      <div className="pointer-events-auto flex flex-wrap items-center gap-2">
        {/* Dual Game Switcher Pill */}
        <div
          className={`flex items-center gap-1 rounded-2xl border p-1 backdrop-blur-md shadow-lg ${panelCls}`}
        >
          <button
            onClick={() => setActiveGame('xiangqi')}
            className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition sm:text-sm ${
              !isChess
                ? 'bg-gradient-to-r from-amber-500 to-red-700 text-amber-50 shadow-md'
                : isDark
                ? 'text-stone-300 hover:bg-white/10'
                : 'text-stone-700 hover:bg-black/5'
            }`}
          >
            <span className="font-calligraphy text-base">將</span>
            <span>Cờ Tướng</span>
          </button>

          <button
            onClick={() => setActiveGame('chess')}
            className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition sm:text-sm ${
              isChess
                ? 'bg-gradient-to-r from-indigo-600 via-purple-700 to-amber-600 text-amber-50 shadow-md'
                : isDark
                ? 'text-stone-300 hover:bg-white/10'
                : 'text-stone-700 hover:bg-black/5'
            }`}
          >
            <span className="text-base">♔</span>
            <span>Cờ Vua Phù Thủy</span>
          </button>
        </div>

        {/* Turn & Mode Status */}
        <div
          className={`flex items-center gap-2.5 rounded-2xl border px-3.5 py-2 backdrop-blur-md shadow-lg ${panelCls}`}
        >
          <span
            className={`h-3 w-3 rounded-full shadow-sm ${turnDotColor} ${
              status === 'playing' ? 'animate-pulse' : ''
            }`}
          />
          <div className="leading-tight">
            <div className="flex items-center gap-1.5 text-xs font-semibold sm:text-sm">
              {status !== 'playing' ? (
                <span>Trận đấu kết thúc</span>
              ) : (
                <>
                  <span>Lượt: {turnLabel}</span>
                  {isCurrentInCheck && (
                    <span className="rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                      CHIẾU!
                    </span>
                  )}
                </>
              )}
            </div>
            <div className={`text-[11px] ${aiThinking ? 'text-amber-400 animate-pulse' : 'opacity-65'}`}>
              {aiThinking
                ? isChess
                  ? 'Phù thủy AI đang niệm nước đi...'
                  : 'Quân sư AI đang suy tính...'
                : mode === 'pve'
                ? `Đấu Máy • ${DIFF_LABELS[difficulty]}`
                : '2 Người Cùng Máy'}
            </div>
          </div>
        </div>
      </div>

      {/* Right: Camera, Theme, Audio & New Game Controls */}
      <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 sm:gap-2">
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

        <div
          className={`flex items-center gap-1 rounded-xl border p-1 backdrop-blur-md shadow-lg ${panelCls}`}
        >
          <button
            onClick={() => {
              const order: CameraPreset[] = ['tactical', 'low', 'topdown'];
              setCameraPreset(order[(order.indexOf(cameraPreset) + 1) % order.length]);
            }}
            title="Đổi góc nhìn camera"
            className={`md:hidden rounded-lg border border-transparent p-2 transition ${btnBase}`}
          >
            <Camera className="h-4 w-4" />
          </button>

          <button
            onClick={toggleFlip}
            title="Xoay bàn cờ 180°"
            className={`rounded-lg border border-transparent p-2 transition ${btnBase}`}
          >
            <RotateCw className="h-4 w-4" />
          </button>

          <button
            onClick={toggleActionCam}
            title={actionCamEnabled ? 'Tắt Action-Cam khi ăn quân' : 'Bật Action-Cam khi ăn quân'}
            className={`rounded-lg border border-transparent p-2 transition ${
              actionCamEnabled ? 'bg-amber-500/20 text-amber-400' : btnBase
            }`}
          >
            <Film className="h-4 w-4" />
          </button>

          <button
            onClick={toggleTheme}
            title={
              isDark
                ? isChess
                  ? 'Chuyển sang Đại Sảnh Sáng'
                  : 'Chuyển sang Thư Phòng Sáng'
                : isChess
                ? 'Chuyển sang Đại Sảnh Đêm (Nến Bay)'
                : 'Chuyển sang Soái Phủ Đèn Lồng'
            }
            className={`flex items-center gap-1.5 rounded-lg border border-transparent px-2.5 py-1.5 text-xs font-medium transition ${btnBase}`}
          >
            {isDark ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-indigo-700" />
            )}
            <span className="hidden lg:inline">{isDark ? 'Sáng' : 'Tối'}</span>
          </button>

          <button
            onClick={xq.toggleSound}
            title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
            className={`rounded-lg border border-transparent p-2 transition ${btnBase}`}
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4" />
            ) : (
              <VolumeX className="h-4 w-4 opacity-50" />
            )}
          </button>

          <button
            onClick={xq.toggleBgm}
            title={bgmEnabled ? 'Tắt nhạc nền' : 'Bật nhạc nền'}
            className={`rounded-lg border border-transparent p-2 transition ${
              bgmEnabled ? 'bg-amber-500/20 text-amber-400' : btnBase
            }`}
          >
            <Music className="h-4 w-4" />
          </button>

          <button
            onClick={openUpgrade}
            title="Nâng cấp mô hình 3D (Tripo3D .glb)"
            className={`rounded-lg border border-transparent p-2 transition ${btnBase}`}
          >
            <Box className="h-4 w-4" />
          </button>
        </div>

        <button
          onClick={openSetup}
          className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 px-3.5 py-2 text-xs font-bold text-stone-950 shadow-lg shadow-amber-900/30 transition hover:brightness-110 active:scale-95 sm:text-sm"
        >
          <PlusCircle className="h-4 w-4" />
          <span>Ván mới</span>
        </button>
      </div>
    </header>
  );
};
