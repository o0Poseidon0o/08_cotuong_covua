import { create } from 'zustand';
import {
  boardToPositionKey,
  cloneBoard,
  createInitialBoard,
  oppositeSide,
} from '../core/constants';
import {
  applyMoveImmutable,
  evaluateGameEnd,
  getBlockedHints,
  getLegalMovesForPiece,
  isInCheck,
} from '../core/rules';
import {
  BlockedHint,
  BoardGrid,
  CameraPreset,
  Difficulty,
  EndReason,
  GameMode,
  GameStatus,
  Move,
  Piece,
  PieceRenderMode,
  PieceType,
  Pos,
  Side,
  ThemeMode,
} from '../core/types';
import type { AIWorkerRequest, AIWorkerResponse } from '../workers/ai.worker';
import { soundEngine } from '../audio/soundEngine';

export interface ActiveMoveAnim {
  id: number;
  move: Move;
  startedAt: number;
  durationMs: number;
  impactRatio: number;
}

export interface DyingPiece {
  id: number;
  piece: Piece;
  attackerType: PieceType;
  attackerSide: Side;
  fromPos: Pos;
  startedAt: number; // When the impact begins dissolving/knocking back
  durationMs: number;
}

export interface VFXEvent {
  id: number;
  move: Move;
  startedAt: number;
  impactAt: number;
  endAt: number;
}

export interface BattleBanner {
  id: number;
  title: string;
  subtitle: string;
  tone: 'crimson' | 'gold' | 'jade';
}

interface HistorySnapshot {
  board: BoardGrid;
  turn: Side;
  capturedRed: Piece[];
  capturedBlack: Piece[];
  movesWithoutCapture: number;
  positionCounts: Record<string, number>;
  lastMove: Move | null;
}

interface GameState {
  board: BoardGrid;
  turn: Side;
  mode: GameMode;
  playerSide: Side; // Human side in PvE
  difficulty: Difficulty;
  autoFlipLocal: boolean;
  boardFlipped: boolean;
  theme: ThemeMode;
  cameraPreset: CameraPreset;
  pieceRenderMode: PieceRenderMode;
  actionCamEnabled: boolean;
  soundEnabled: boolean;
  bgmEnabled: boolean;

  status: GameStatus;
  endReason?: EndReason;
  inCheckSide: Side | null;

  selectedPieceId: string | null;
  legalMovesForSelected: Move[];
  blockedHints: BlockedHint[];
  hintMove: Move | null;
  lastMove: Move | null;
  moveHistory: Move[];
  capturedRed: Piece[]; // Red pieces captured by Black
  capturedBlack: Piece[]; // Black pieces captured by Red
  movesWithoutCapture: number;
  positionCounts: Record<string, number>;
  undoStack: HistorySnapshot[];

  aiThinking: boolean;
  aiMeta: { depth: number; nodes: number } | null;

  activeAnim: ActiveMoveAnim | null;
  dyingPieces: DyingPiece[];
  vfxEvents: VFXEvent[];
  banner: BattleBanner | null;
  cameraShakeAt: number;
  cameraShakeIntensity: number;

  setupModalOpen: boolean;
  upgradeModalOpen: boolean;

  // Actions
  selectSquare: (row: number, col: number) => void;
  selectPieceById: (pieceId: string) => void;
  clearSelection: () => void;
  executeMove: (move: Move) => void;
  undoMove: () => void;
  requestHint: () => void;
  resignGame: () => void;
  startNewGame: (opts?: {
    mode?: GameMode;
    playerSide?: Side;
    difficulty?: Difficulty;
    autoFlipLocal?: boolean;
  }) => void;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setCameraPreset: (preset: CameraPreset) => void;
  toggleBoardFlip: () => void;
  setActionCamEnabled: (v: boolean) => void;
  toggleSound: () => void;
  toggleBgm: () => void;
  setPieceRenderMode: (mode: PieceRenderMode) => void;
  setSetupModalOpen: (open: boolean) => void;
  setUpgradeModalOpen: (open: boolean) => void;
  cleanupExpiredEffects: (now: number) => void;
}

// Piece-specific movement timing & impact moments
function getMoveTiming(move: Move): { durationMs: number; impactRatio: number } {
  const dist = Math.hypot(move.to.row - move.from.row, move.to.col - move.from.col);
  if (move.captured) {
    switch (move.pieceType) {
      case 'cannon':
        // Catapult fires arc (0..0.52), explosion impact at 0.52, cannon advances (0.58..1.0)
        return { durationMs: 1120, impactRatio: 0.52 };
      case 'horse':
        // High L-leap + blade slash on landing
        return { durationMs: 740, impactRatio: 0.78 };
      case 'chariot':
        // Rapid ramming charge scaled slightly by distance
        return { durationMs: Math.min(760, 480 + dist * 40), impactRatio: 0.76 };
      case 'elephant':
        // Heavy weighty stomp
        return { durationMs: 780, impactRatio: 0.78 };
      case 'advisor':
        // Swift sealing strike
        return { durationMs: 620, impactRatio: 0.66 };
      case 'general':
        // Majestic lightning execution
        return { durationMs: 740, impactRatio: 0.65 };
      case 'soldier':
        // Crisp spear lunge
        return { durationMs: 560, impactRatio: 0.72 };
    }
  }

  switch (move.pieceType) {
    case 'chariot':
      return { durationMs: Math.min(620, 320 + dist * 42), impactRatio: 1 };
    case 'horse':
      return { durationMs: 560, impactRatio: 1 };
    case 'elephant':
      return { durationMs: 600, impactRatio: 1 };
    case 'cannon':
      return { durationMs: Math.min(620, 340 + dist * 40), impactRatio: 1 };
    default:
      return { durationMs: 420, impactRatio: 1 };
  }
}

let animSeq = 1;
let aiRequestSeq = 1;
let aiWorker: Worker | null = null;
let pendingAiTimer: ReturnType<typeof setTimeout> | null = null;
let pendingBannerTimer: ReturnType<typeof setTimeout> | null = null;
let pendingImpactTimer: ReturnType<typeof setTimeout> | null = null;

function getAIWorker(): Worker {
  if (!aiWorker) {
    aiWorker = new Worker(new URL('../workers/ai.worker.ts', import.meta.url), {
      type: 'module',
    });
  }
  return aiWorker;
}

function cancelPendingAI() {
  aiRequestSeq++;
  if (pendingAiTimer) {
    clearTimeout(pendingAiTimer);
    pendingAiTimer = null;
  }
}

function createInitialStateSlices() {
  const board = createInitialBoard();
  const posKey = boardToPositionKey(board, 'red');
  return {
    board,
    turn: 'red' as Side,
    status: 'playing' as GameStatus,
    endReason: undefined as EndReason | undefined,
    inCheckSide: null as Side | null,
    selectedPieceId: null as string | null,
    legalMovesForSelected: [] as Move[],
    blockedHints: [] as BlockedHint[],
    hintMove: null as Move | null,
    lastMove: null as Move | null,
    moveHistory: [] as Move[],
    capturedRed: [] as Piece[],
    capturedBlack: [] as Piece[],
    movesWithoutCapture: 0,
    positionCounts: { [posKey]: 1 } as Record<string, number>,
    undoStack: [] as HistorySnapshot[],
    aiThinking: false,
    aiMeta: null as { depth: number; nodes: number } | null,
    activeAnim: null as ActiveMoveAnim | null,
    dyingPieces: [] as DyingPiece[],
    vfxEvents: [] as VFXEvent[],
    banner: null as BattleBanner | null,
  };
}

export const useGameStore = create<GameState>((set, get) => {
  const showBanner = (title: string, subtitle: string, tone: BattleBanner['tone']) => {
    const id = ++animSeq;
    set({ banner: { id, title, subtitle, tone } });
    if (pendingBannerTimer) clearTimeout(pendingBannerTimer);
    pendingBannerTimer = setTimeout(() => {
      if (get().banner?.id === id) {
        set({ banner: null });
      }
    }, 1850);
  };

  const scheduleAITurnIfNeeded = (delayMs: number) => {
    const st = get();
    if (st.status !== 'playing') return;
    if (st.mode !== 'pve') return;
    if (st.turn === st.playerSide) return;

    cancelPendingAI();
    const reqId = ++aiRequestSeq;
    set({ aiThinking: true });

    pendingAiTimer = setTimeout(() => {
      const cur = get();
      if (cur.status !== 'playing' || cur.mode !== 'pve' || cur.turn === cur.playerSide) {
        set({ aiThinking: false });
        return;
      }

      const worker = getAIWorker();
      const onMsg = (ev: MessageEvent<AIWorkerResponse>) => {
        if (ev.data.id !== reqId) return;
        worker.removeEventListener('message', onMsg);
        const latest = get();
        if (latest.status !== 'playing' || latest.turn === latest.playerSide) {
          set({ aiThinking: false });
          return;
        }
        set({
          aiThinking: false,
          aiMeta: {
            depth: ev.data.result.depthReached,
            nodes: ev.data.result.nodes,
          },
        });
        if (ev.data.result.move) {
          latest.executeMove(ev.data.result.move);
        }
      };

      worker.addEventListener('message', onMsg);
      const req: AIWorkerRequest = {
        id: reqId,
        board: cur.board,
        side: cur.turn,
        difficulty: cur.difficulty,
      };
      worker.postMessage(req);
    }, delayMs);
  };

  return {
    ...createInitialStateSlices(),
    mode: 'pve',
    playerSide: 'red',
    difficulty: 'medium',
    autoFlipLocal: false,
    boardFlipped: false,
    theme: 'dark',
    cameraPreset: 'tactical',
    pieceRenderMode: '2.5d',
    actionCamEnabled: true,
    soundEnabled: true,
    bgmEnabled: false,
    cameraShakeAt: 0,
    cameraShakeIntensity: 0,
    setupModalOpen: false,
    upgradeModalOpen: false,

    selectSquare: (row, col) => {
      const st = get();
      if (st.status !== 'playing') return;
      if (st.mode === 'pve' && st.turn !== st.playerSide) return;
      if (st.aiThinking) return;

      // Prevent clicking a new move mid-capture animation
      const now = performance.now();
      if (st.activeAnim && now < st.activeAnim.startedAt + st.activeAnim.durationMs * 0.85) {
        return;
      }

      // Check if clicking a legal destination of currently selected piece
      if (st.selectedPieceId) {
        const chosen = st.legalMovesForSelected.find(
          (m) => m.to.row === row && m.to.col === col
        );
        if (chosen) {
          st.executeMove(chosen);
          return;
        }
      }

      // Otherwise check if selecting a friendly piece
      const clicked = st.board[row][col];
      if (clicked && clicked.side === st.turn) {
        if (clicked.id === st.selectedPieceId) {
          set({ selectedPieceId: null, legalMovesForSelected: [], blockedHints: [] });
          return;
        }
        soundEngine.playSelect();
        const legal = getLegalMovesForPiece(st.board, clicked);
        const blocked = getBlockedHints(st.board, clicked);
        set({
          selectedPieceId: clicked.id,
          legalMovesForSelected: legal,
          blockedHints: blocked,
        });
      } else {
        set({ selectedPieceId: null, legalMovesForSelected: [], blockedHints: [] });
      }
    },

    selectPieceById: (pieceId) => {
      const st = get();
      for (let r = 0; r < st.board.length; r++) {
        for (let c = 0; c < st.board[r].length; c++) {
          if (st.board[r][c]?.id === pieceId) {
            st.selectSquare(r, c);
            return;
          }
        }
      }
    },

    clearSelection: () => {
      set({ selectedPieceId: null, legalMovesForSelected: [], blockedHints: [] });
    },

    executeMove: (move) => {
      const st = get();
      if (st.status !== 'playing') return;

      const snapshot: HistorySnapshot = {
        board: cloneBoard(st.board),
        turn: st.turn,
        capturedRed: [...st.capturedRed],
        capturedBlack: [...st.capturedBlack],
        movesWithoutCapture: st.movesWithoutCapture,
        positionCounts: { ...st.positionCounts },
        lastMove: st.lastMove,
      };

      const nextBoard = applyMoveImmutable(st.board, move);
      const nextTurn = oppositeSide(st.turn);
      const nextCapturedRed = [...st.capturedRed];
      const nextCapturedBlack = [...st.capturedBlack];
      if (move.captured) {
        if (move.captured.side === 'red') nextCapturedRed.push(move.captured);
        else nextCapturedBlack.push(move.captured);
      }

      const nextMovesWithoutCapture = move.captured ? 0 : st.movesWithoutCapture + 1;
      const posKey = boardToPositionKey(nextBoard, nextTurn);
      const nextPositionCounts = {
        ...st.positionCounts,
        [posKey]: (st.positionCounts[posKey] ?? 0) + 1,
      };

      const enemyInCheck = isInCheck(nextBoard, nextTurn);
      const endCheck = evaluateGameEnd(
        nextBoard,
        nextTurn,
        nextMovesWithoutCapture,
        nextPositionCounts,
        posKey
      );

      const now = performance.now();
      const { durationMs, impactRatio } = getMoveTiming(move);
      const id = ++animSeq;
      const impactAt = now + durationMs * impactRatio;

      const activeAnim: ActiveMoveAnim = {
        id,
        move,
        startedAt: now,
        durationMs,
        impactRatio,
      };

      const nextDying = [...st.dyingPieces];
      const nextVfx = [...st.vfxEvents];

      if (move.captured) {
        nextDying.push({
          id,
          piece: move.captured,
          attackerType: move.pieceType,
          attackerSide: move.side,
          fromPos: move.from,
          startedAt: impactAt,
          durationMs: 900,
        });
        nextVfx.push({
          id,
          move,
          startedAt: now,
          impactAt,
          endAt: impactAt + 1250,
        });
      }

      // Play launch / movement audio immediately
      soundEngine.playMoveLaunch(move.pieceType, Boolean(move.captured));

      if (pendingImpactTimer) clearTimeout(pendingImpactTimer);
      pendingImpactTimer = setTimeout(() => {
        if (move.captured) {
          soundEngine.playCaptureImpact(move.pieceType);
          const intensity =
            move.pieceType === 'cannon' || move.pieceType === 'chariot' || move.pieceType === 'elephant'
              ? 0.24
              : 0.14;
          set({ cameraShakeAt: performance.now(), cameraShakeIntensity: intensity });
        } else {
          soundEngine.playPieceLand(move.pieceType);
        }

        if (endCheck.status !== 'playing') {
          if (endCheck.status === 'draw') {
            soundEngine.playDraw();
            showBanner('HÒA CỜ', 'Bất phân thắng bại', 'gold');
          } else {
            soundEngine.playVictory();
            const winnerLabel = endCheck.status === 'red_win' ? 'HÁN QUÂN ĐẠI THẮNG' : 'SỞ QUÂN ĐẠI THẮNG';
            showBanner(
              endCheck.reason === 'checkmate' ? 'CHIẾU BÍ!' : 'TUYỆT SÁT!',
              winnerLabel,
              endCheck.status === 'red_win' ? 'crimson' : 'jade'
            );
          }
        } else if (enemyInCheck) {
          soundEngine.playCheck();
          showBanner(
            'CHIẾU TƯỚNG!',
            nextTurn === 'red' ? 'Soái Đỏ lâm nguy' : 'Tướng Đen lâm nguy',
            'crimson'
          );
        } else if (move.crossedRiver) {
          soundEngine.playRiverCross();
          showBanner(
            'QUÁ HÀ!',
            `${move.side === 'red' ? 'Binh Đỏ' : 'Tốt Đen'} vượt sông công thành`,
            'gold'
          );
        }
      }, Math.max(80, durationMs * impactRatio));

      const shouldFlip =
        st.mode === 'local' && st.autoFlipLocal && endCheck.status === 'playing'
          ? nextTurn === 'black'
          : st.boardFlipped;

      set({
        board: nextBoard,
        turn: nextTurn,
        status: endCheck.status,
        endReason: endCheck.reason,
        inCheckSide: enemyInCheck ? nextTurn : null,
        selectedPieceId: null,
        legalMovesForSelected: [],
        blockedHints: [],
        hintMove: null,
        lastMove: move,
        moveHistory: [...st.moveHistory, move],
        capturedRed: nextCapturedRed,
        capturedBlack: nextCapturedBlack,
        movesWithoutCapture: nextMovesWithoutCapture,
        positionCounts: nextPositionCounts,
        undoStack: [...st.undoStack, snapshot],
        activeAnim,
        dyingPieces: nextDying,
        vfxEvents: nextVfx,
        boardFlipped: shouldFlip,
      });

      if (endCheck.status === 'playing' && st.mode === 'pve' && nextTurn !== st.playerSide) {
        scheduleAITurnIfNeeded(durationMs + 220);
      }
    },

    undoMove: () => {
      const st = get();
      if (st.undoStack.length === 0) return;

      cancelPendingAI();
      if (pendingImpactTimer) clearTimeout(pendingImpactTimer);

      // In PvE, undo 2 plies (AI's reply + Player's move) unless AI is currently thinking or player just moved
      const pliesToPop =
        st.mode === 'pve' && st.turn === st.playerSide && st.undoStack.length >= 2 ? 2 : 1;

      const targetIdx = Math.max(0, st.undoStack.length - pliesToPop);
      const snap = st.undoStack[targetIdx];
      const nextUndoStack = st.undoStack.slice(0, targetIdx);
      const nextHistory = st.moveHistory.slice(0, targetIdx);

      soundEngine.playUndo();

      set({
        board: cloneBoard(snap.board),
        turn: snap.turn,
        status: 'playing',
        endReason: undefined,
        inCheckSide: isInCheck(snap.board, snap.turn) ? snap.turn : null,
        selectedPieceId: null,
        legalMovesForSelected: [],
        blockedHints: [],
        hintMove: null,
        lastMove: snap.lastMove,
        moveHistory: nextHistory,
        capturedRed: [...snap.capturedRed],
        capturedBlack: [...snap.capturedBlack],
        movesWithoutCapture: snap.movesWithoutCapture,
        positionCounts: { ...snap.positionCounts },
        undoStack: nextUndoStack,
        aiThinking: false,
        activeAnim: null,
        dyingPieces: [],
        vfxEvents: [],
        banner: null,
      });
    },

    requestHint: () => {
      const st = get();
      if (st.status !== 'playing' || st.aiThinking) return;
      if (st.mode === 'pve' && st.turn !== st.playerSide) return;

      const reqId = ++aiRequestSeq;
      set({ aiThinking: true });
      const worker = getAIWorker();
      const onMsg = (ev: MessageEvent<AIWorkerResponse>) => {
        if (ev.data.id !== reqId) return;
        worker.removeEventListener('message', onMsg);
        set({
          aiThinking: false,
          hintMove: ev.data.result.move,
        });
        if (ev.data.result.move) {
          soundEngine.playSelect();
        }
      };
      worker.addEventListener('message', onMsg);
      worker.postMessage({
        id: reqId,
        board: st.board,
        side: st.turn,
        difficulty: 'hard',
      } satisfies AIWorkerRequest);
    },

    resignGame: () => {
      const st = get();
      if (st.status !== 'playing') return;
      cancelPendingAI();
      const loser = st.mode === 'pve' ? st.playerSide : st.turn;
      const winStatus: GameStatus = loser === 'red' ? 'black_win' : 'red_win';
      soundEngine.playVictory();
      set({
        status: winStatus,
        endReason: 'resign',
        aiThinking: false,
        selectedPieceId: null,
        legalMovesForSelected: [],
        blockedHints: [],
      });
    },

    startNewGame: (opts) => {
      cancelPendingAI();
      if (pendingImpactTimer) clearTimeout(pendingImpactTimer);
      const prev = get();
      const mode = opts?.mode ?? prev.mode;
      const playerSide = opts?.playerSide ?? prev.playerSide;
      const difficulty = opts?.difficulty ?? prev.difficulty;
      const autoFlipLocal = opts?.autoFlipLocal ?? prev.autoFlipLocal;

      const initialFlip = mode === 'pve' ? playerSide === 'black' : false;

      soundEngine.playNewGame();

      set({
        ...createInitialStateSlices(),
        mode,
        playerSide,
        difficulty,
        autoFlipLocal,
        boardFlipped: initialFlip,
        setupModalOpen: false,
      });

      if (mode === 'pve' && playerSide === 'black') {
        scheduleAITurnIfNeeded(550);
      }
    },

    setTheme: (theme) => set({ theme }),
    toggleTheme: () => set((s) => ({ theme: s.theme === 'dark' ? 'light' : 'dark' })),
    setCameraPreset: (cameraPreset) => set({ cameraPreset }),
    toggleBoardFlip: () => set((s) => ({ boardFlipped: !s.boardFlipped })),
    setActionCamEnabled: (actionCamEnabled) => set({ actionCamEnabled }),
    toggleSound: () =>
      set((s) => {
        const next = !s.soundEnabled;
        soundEngine.setMuted(!next);
        return { soundEnabled: next };
      }),
    toggleBgm: () =>
      set((s) => {
        const next = !s.bgmEnabled;
        soundEngine.setBgmEnabled(next);
        return { bgmEnabled: next };
      }),
    setPieceRenderMode: (pieceRenderMode) => set({ pieceRenderMode }),
    setSetupModalOpen: (setupModalOpen) => set({ setupModalOpen }),
    setUpgradeModalOpen: (upgradeModalOpen) => set({ upgradeModalOpen }),

    cleanupExpiredEffects: (now) => {
      const st = get();
      let changed = false;
      let nextAnim = st.activeAnim;
      if (nextAnim && now > nextAnim.startedAt + nextAnim.durationMs + 140) {
        nextAnim = null;
        changed = true;
      }
      const nextDying = st.dyingPieces.filter(
        (d) => now < d.startedAt + d.durationMs + 120
      );
      if (nextDying.length !== st.dyingPieces.length) changed = true;

      const nextVfx = st.vfxEvents.filter((v) => now < v.endAt + 120);
      if (nextVfx.length !== st.vfxEvents.length) changed = true;

      if (changed) {
        set({
          activeAnim: nextAnim,
          dyingPieces: nextDying,
          vfxEvents: nextVfx,
        });
      }
    },
  };
});
