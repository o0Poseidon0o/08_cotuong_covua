import { create } from 'zustand';
import {
  chessPositionToKey,
  cloneChessPosition,
  createInitialChessPosition,
} from '../chess/constants';
import {
  applyChessMove,
  evaluateChessEnd,
  getLegalChessMovesForPiece,
  isChessInCheck,
} from '../chess/rules';
import {
  ChessEndReason,
  ChessMove,
  ChessPiece,
  ChessPieceType,
  ChessPosition,
  ChessSide,
  ChessStatus,
  PromotionType,
} from '../chess/types';
import {
  CameraPreset,
  Difficulty,
  GameMode,
  PieceRenderMode,
  Pos,
  ThemeMode,
} from '../core/types';
import type {
  ChessAIWorkerRequest,
  ChessAIWorkerResponse,
} from '../workers/chessAi.worker';
import { soundEngine } from '../audio/soundEngine';
import { BattleBanner } from './gameStore';

export interface ActiveChessAnim {
  id: number;
  move: ChessMove;
  startedAt: number;
  durationMs: number;
  impactRatio: number;
}

export interface DyingChessPiece {
  id: number;
  piece: ChessPiece;
  pos: Pos; // Actual square where the victim shattered (important for En Passant!)
  attackerType: ChessPieceType;
  attackerSide: ChessSide;
  fromPos: Pos;
  startedAt: number;
  durationMs: number;
}

export interface ChessVFXEvent {
  id: number;
  move: ChessMove;
  startedAt: number;
  impactAt: number;
  endAt: number;
}

interface ChessSnapshot {
  position: ChessPosition;
  capturedWhite: ChessPiece[];
  capturedBlack: ChessPiece[];
  positionCounts: Record<string, number>;
  lastMove: ChessMove | null;
}

interface ChessGameState {
  position: ChessPosition;
  mode: GameMode;
  playerSide: ChessSide;
  difficulty: Difficulty;
  autoFlipLocal: boolean;
  boardFlipped: boolean;
  theme: ThemeMode;
  cameraPreset: CameraPreset;
  pieceRenderMode: PieceRenderMode;
  actionCamEnabled: boolean;

  status: ChessStatus;
  endReason?: ChessEndReason;
  inCheckSide: ChessSide | null;

  selectedPieceId: string | null;
  legalMovesForSelected: ChessMove[];
  pendingPromotionMoves: ChessMove[] | null;
  hintMove: ChessMove | null;
  lastMove: ChessMove | null;
  moveHistory: ChessMove[];
  capturedWhite: ChessPiece[];
  capturedBlack: ChessPiece[];
  positionCounts: Record<string, number>;
  undoStack: ChessSnapshot[];

  aiThinking: boolean;
  activeAnim: ActiveChessAnim | null;
  dyingPieces: DyingChessPiece[];
  vfxEvents: ChessVFXEvent[];
  banner: BattleBanner | null;
  cameraShakeAt: number;
  cameraShakeIntensity: number;

  setupModalOpen: boolean;
  upgradeModalOpen: boolean;

  selectSquare: (row: number, col: number) => void;
  selectPieceById: (pieceId: string) => void;
  choosePromotion: (promo: PromotionType) => void;
  cancelPromotion: () => void;
  executeMove: (move: ChessMove) => void;
  undoMove: () => void;
  requestHint: () => void;
  resignGame: () => void;
  startNewGame: (opts?: {
    mode?: GameMode;
    playerSide?: ChessSide;
    difficulty?: Difficulty;
    autoFlipLocal?: boolean;
  }) => void;
  toggleTheme: () => void;
  setCameraPreset: (preset: CameraPreset) => void;
  toggleBoardFlip: () => void;
  setActionCamEnabled: (v: boolean) => void;
  setPieceRenderMode: (mode: PieceRenderMode) => void;
  setSetupModalOpen: (open: boolean) => void;
  setUpgradeModalOpen: (open: boolean) => void;
  cleanupExpiredEffects: (now: number) => void;
}

function getChessMoveTiming(move: ChessMove): { durationMs: number; impactRatio: number } {
  const dist = Math.hypot(move.to.row - move.from.row, move.to.col - move.from.col);
  if (move.captured) {
    switch (move.pieceType) {
      case 'bishop':
        // Bishop casts arcane spell beam (0..0.48), explodes stone (0.48), glides to square (0.55..1.0)
        return { durationMs: 1020, impactRatio: 0.48 };
      case 'knight':
        // High warhorse leap + flail smash on landing
        return { durationMs: 740, impactRatio: 0.78 };
      case 'rook':
        // Heavy grinding castle charge slam
        return { durationMs: Math.min(780, 500 + dist * 42), impactRatio: 0.76 };
      case 'queen':
        // Floating arcane sweep & blast
        return { durationMs: Math.min(760, 480 + dist * 38), impactRatio: 0.72 };
      case 'king':
        // Greatsword pillar cleave
        return { durationMs: 700, impactRatio: 0.68 };
      case 'pawn':
        return { durationMs: 560, impactRatio: 0.72 };
    }
  }
  if (move.isCastling) return { durationMs: 680, impactRatio: 1 };
  if (move.pieceType === 'knight') return { durationMs: 560, impactRatio: 1 };
  if (move.pieceType === 'rook' || move.pieceType === 'queen' || move.pieceType === 'bishop') {
    return { durationMs: Math.min(600, 340 + dist * 38), impactRatio: 1 };
  }
  return { durationMs: 420, impactRatio: 1 };
}

let chessAnimSeq = 1;
let chessAiSeq = 1;
let chessWorker: Worker | null = null;
let chessAiTimer: ReturnType<typeof setTimeout> | null = null;
let chessBannerTimer: ReturnType<typeof setTimeout> | null = null;
let chessImpactTimer: ReturnType<typeof setTimeout> | null = null;

function getChessWorker(): Worker {
  if (!chessWorker) {
    chessWorker = new Worker(new URL('../workers/chessAi.worker.ts', import.meta.url), {
      type: 'module',
    });
  }
  return chessWorker;
}

function cancelChessAI() {
  chessAiSeq++;
  if (chessAiTimer) {
    clearTimeout(chessAiTimer);
    chessAiTimer = null;
  }
}

function createInitialSlices() {
  const position = createInitialChessPosition();
  const key = chessPositionToKey(position);
  return {
    position,
    status: 'playing' as ChessStatus,
    endReason: undefined as ChessEndReason | undefined,
    inCheckSide: null as ChessSide | null,
    selectedPieceId: null as string | null,
    legalMovesForSelected: [] as ChessMove[],
    pendingPromotionMoves: null as ChessMove[] | null,
    hintMove: null as ChessMove | null,
    lastMove: null as ChessMove | null,
    moveHistory: [] as ChessMove[],
    capturedWhite: [] as ChessPiece[],
    capturedBlack: [] as ChessPiece[],
    positionCounts: { [key]: 1 } as Record<string, number>,
    undoStack: [] as ChessSnapshot[],
    aiThinking: false,
    activeAnim: null as ActiveChessAnim | null,
    dyingPieces: [] as DyingChessPiece[],
    vfxEvents: [] as ChessVFXEvent[],
    banner: null as BattleBanner | null,
  };
}

export const useChessStore = create<ChessGameState>((set, get) => {
  const showBanner = (title: string, subtitle: string, tone: BattleBanner['tone']) => {
    const id = ++chessAnimSeq;
    set({ banner: { id, title, subtitle, tone } });
    if (chessBannerTimer) clearTimeout(chessBannerTimer);
    chessBannerTimer = setTimeout(() => {
      if (get().banner?.id === id) set({ banner: null });
    }, 1850);
  };

  const scheduleChessAI = (delayMs: number) => {
    const st = get();
    if (st.status !== 'playing') return;
    if (st.mode !== 'pve') return;
    if (st.position.turn === st.playerSide) return;

    cancelChessAI();
    const reqId = ++chessAiSeq;
    set({ aiThinking: true });

    chessAiTimer = setTimeout(() => {
      const cur = get();
      if (
        cur.status !== 'playing' ||
        cur.mode !== 'pve' ||
        cur.position.turn === cur.playerSide
      ) {
        set({ aiThinking: false });
        return;
      }

      const worker = getChessWorker();
      const onMsg = (ev: MessageEvent<ChessAIWorkerResponse>) => {
        if (ev.data.id !== reqId) return;
        worker.removeEventListener('message', onMsg);
        const latest = get();
        if (latest.status !== 'playing' || latest.position.turn === latest.playerSide) {
          set({ aiThinking: false });
          return;
        }
        set({ aiThinking: false });
        if (ev.data.result.move) {
          latest.executeMove(ev.data.result.move);
        }
      };

      worker.addEventListener('message', onMsg);
      const req: ChessAIWorkerRequest = {
        id: reqId,
        position: cur.position,
        difficulty: cur.difficulty,
      };
      worker.postMessage(req);
    }, delayMs);
  };

  return {
    ...createInitialSlices(),
    mode: 'pve',
    playerSide: 'white',
    difficulty: 'medium',
    autoFlipLocal: false,
    boardFlipped: false,
    theme: 'dark',
    cameraPreset: 'tactical',
    pieceRenderMode: '2.5d',
    actionCamEnabled: true,
    cameraShakeAt: 0,
    cameraShakeIntensity: 0,
    setupModalOpen: false,
    upgradeModalOpen: false,

    selectSquare: (row, col) => {
      const st = get();
      if (st.status !== 'playing' || st.aiThinking || st.pendingPromotionMoves) return;
      if (st.mode === 'pve' && st.position.turn !== st.playerSide) return;

      const now = performance.now();
      if (st.activeAnim && now < st.activeAnim.startedAt + st.activeAnim.durationMs * 0.82) {
        return;
      }

      if (st.selectedPieceId) {
        const matching = st.legalMovesForSelected.filter(
          (m) => m.to.row === row && m.to.col === col
        );
        if (matching.length > 0) {
          if (matching.length > 1 && matching[0].promotion) {
            // Open Hogwarts Pawn Promotion Picker Modal!
            soundEngine.playSelect();
            set({ pendingPromotionMoves: matching });
            return;
          }
          st.executeMove(matching[0]);
          return;
        }
      }

      const clicked = st.position.board[row][col];
      if (clicked && clicked.side === st.position.turn) {
        if (clicked.id === st.selectedPieceId) {
          set({ selectedPieceId: null, legalMovesForSelected: [] });
          return;
        }
        soundEngine.playSelect();
        const legal = getLegalChessMovesForPiece(st.position, clicked, true);
        set({ selectedPieceId: clicked.id, legalMovesForSelected: legal });
      } else {
        set({ selectedPieceId: null, legalMovesForSelected: [] });
      }
    },

    selectPieceById: (pieceId) => {
      const st = get();
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          if (st.position.board[r][c]?.id === pieceId) {
            st.selectSquare(r, c);
            return;
          }
        }
      }
    },

    choosePromotion: (promo) => {
      const st = get();
      if (!st.pendingPromotionMoves) return;
      const chosen = st.pendingPromotionMoves.find((m) => m.promotion === promo);
      set({ pendingPromotionMoves: null });
      if (chosen) st.executeMove(chosen);
    },

    cancelPromotion: () => set({ pendingPromotionMoves: null }),

    executeMove: (move) => {
      const st = get();
      if (st.status !== 'playing') return;

      const snapshot: ChessSnapshot = {
        position: cloneChessPosition(st.position),
        capturedWhite: [...st.capturedWhite],
        capturedBlack: [...st.capturedBlack],
        positionCounts: { ...st.positionCounts },
        lastMove: st.lastMove,
      };

      const nextPos = applyChessMove(st.position, move);
      const nextCapturedWhite = [...st.capturedWhite];
      const nextCapturedBlack = [...st.capturedBlack];
      if (move.captured) {
        if (move.captured.side === 'white') nextCapturedWhite.push(move.captured);
        else nextCapturedBlack.push(move.captured);
      }

      const posKey = chessPositionToKey(nextPos);
      const nextCounts = {
        ...st.positionCounts,
        [posKey]: (st.positionCounts[posKey] ?? 0) + 1,
      };

      const enemyInCheck = isChessInCheck(nextPos.board, nextPos.turn);
      const endCheck = evaluateChessEnd(nextPos, nextCounts, posKey);

      const now = performance.now();
      const { durationMs, impactRatio } = getChessMoveTiming(move);
      const id = ++chessAnimSeq;
      const impactAt = now + durationMs * impactRatio;

      const activeAnim: ActiveChessAnim = {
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
          pos: move.capturedPos ?? move.to,
          attackerType: move.pieceType,
          attackerSide: move.side,
          fromPos: move.from,
          startedAt: impactAt,
          durationMs: 880,
        });
        nextVfx.push({
          id,
          move,
          startedAt: now,
          impactAt,
          endAt: impactAt + 1300,
        });
      } else if (move.promotion) {
        // Trigger golden transfiguration beam even on non-capture promotion!
        nextVfx.push({
          id,
          move,
          startedAt: now,
          impactAt,
          endAt: impactAt + 1200,
        });
      }

      // Launch sound (Wizard's Chess stone scraping / spell cast)
      if (move.pieceType === 'bishop' && move.captured) {
        soundEngine.playSpellCast();
      } else {
        soundEngine.playStoneSlide(move.pieceType === 'rook' || move.pieceType === 'king');
      }

      if (chessImpactTimer) clearTimeout(chessImpactTimer);
      chessImpactTimer = setTimeout(() => {
        if (move.captured) {
          const heavy = move.pieceType === 'rook' || move.pieceType === 'queen' || move.pieceType === 'knight';
          soundEngine.playStoneShatter(heavy ? 1.2 : 0.95);
          set({
            cameraShakeAt: performance.now(),
            cameraShakeIntensity: heavy ? 0.26 : 0.16,
          });
        } else {
          soundEngine.playStoneLand(move.pieceType === 'rook' || move.pieceType === 'king');
        }

        if (move.promotion) {
          soundEngine.playMagicPromotion();
        }

        if (endCheck.status !== 'playing') {
          if (endCheck.status === 'draw') {
            soundEngine.playDraw();
            showBanner(
              endCheck.reason === 'stalemate' ? 'HÒA PAT!' : 'HÒA CỜ',
              'Bất phân thắng bại',
              'gold'
            );
          } else {
            soundEngine.playVictory();
            showBanner(
              'CHIẾU BÍ!',
              endCheck.status === 'white_win'
                ? 'Bạch Ngọc (Trắng) Toàn Thắng'
                : 'Hắc Diện Thạch (Đen) Toàn Thắng',
              endCheck.status === 'white_win' ? 'gold' : 'jade'
            );
          }
        } else if (enemyInCheck) {
          soundEngine.playCheck();
          showBanner(
            'CHIẾU VUA!',
            nextPos.turn === 'white' ? 'Vua Trắng gặp nguy!' : 'Vua Đen gặp nguy!',
            'crimson'
          );
        } else if (move.promotion) {
          showBanner('PHONG CẤP!', 'Phép biến hình hoàn tất', 'gold');
        } else if (move.isCastling) {
          showBanner('NHẬP THÀNH!', 'Phòng tuyến pháo đài kích hoạt', 'jade');
        }
      }, Math.max(80, durationMs * impactRatio));

      const shouldFlip =
        st.mode === 'local' && st.autoFlipLocal && endCheck.status === 'playing'
          ? nextPos.turn === 'black'
          : st.boardFlipped;

      set({
        position: nextPos,
        status: endCheck.status,
        endReason: endCheck.reason,
        inCheckSide: enemyInCheck ? nextPos.turn : null,
        selectedPieceId: null,
        legalMovesForSelected: [],
        pendingPromotionMoves: null,
        hintMove: null,
        lastMove: move,
        moveHistory: [...st.moveHistory, move],
        capturedWhite: nextCapturedWhite,
        capturedBlack: nextCapturedBlack,
        positionCounts: nextCounts,
        undoStack: [...st.undoStack, snapshot],
        activeAnim,
        dyingPieces: nextDying,
        vfxEvents: nextVfx,
        boardFlipped: shouldFlip,
      });

      if (endCheck.status === 'playing' && st.mode === 'pve' && nextPos.turn !== st.playerSide) {
        scheduleChessAI(durationMs + 220);
      }
    },

    undoMove: () => {
      const st = get();
      if (st.undoStack.length === 0) return;

      cancelChessAI();
      if (chessImpactTimer) clearTimeout(chessImpactTimer);

      const plies =
        st.mode === 'pve' && st.position.turn === st.playerSide && st.undoStack.length >= 2
          ? 2
          : 1;
      const idx = Math.max(0, st.undoStack.length - plies);
      const snap = st.undoStack[idx];

      soundEngine.playUndo();

      set({
        position: cloneChessPosition(snap.position),
        status: 'playing',
        endReason: undefined,
        inCheckSide: isChessInCheck(snap.position.board, snap.position.turn)
          ? snap.position.turn
          : null,
        selectedPieceId: null,
        legalMovesForSelected: [],
        pendingPromotionMoves: null,
        hintMove: null,
        lastMove: snap.lastMove,
        moveHistory: st.moveHistory.slice(0, idx),
        capturedWhite: [...snap.capturedWhite],
        capturedBlack: [...snap.capturedBlack],
        positionCounts: { ...snap.positionCounts },
        undoStack: st.undoStack.slice(0, idx),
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
      if (st.mode === 'pve' && st.position.turn !== st.playerSide) return;

      const reqId = ++chessAiSeq;
      set({ aiThinking: true });
      const worker = getChessWorker();
      const onMsg = (ev: MessageEvent<ChessAIWorkerResponse>) => {
        if (ev.data.id !== reqId) return;
        worker.removeEventListener('message', onMsg);
        set({ aiThinking: false, hintMove: ev.data.result.move });
        if (ev.data.result.move) soundEngine.playSelect();
      };
      worker.addEventListener('message', onMsg);
      worker.postMessage({
        id: reqId,
        position: st.position,
        difficulty: 'hard',
      } satisfies ChessAIWorkerRequest);
    },

    resignGame: () => {
      const st = get();
      if (st.status !== 'playing') return;
      cancelChessAI();
      const loser = st.mode === 'pve' ? st.playerSide : st.position.turn;
      soundEngine.playVictory();
      set({
        status: loser === 'white' ? 'black_win' : 'white_win',
        endReason: 'resign',
        aiThinking: false,
        selectedPieceId: null,
        legalMovesForSelected: [],
        pendingPromotionMoves: null,
      });
    },

    startNewGame: (opts) => {
      cancelChessAI();
      if (chessImpactTimer) clearTimeout(chessImpactTimer);
      const prev = get();
      const mode = opts?.mode ?? prev.mode;
      const playerSide = opts?.playerSide ?? prev.playerSide;
      const difficulty = opts?.difficulty ?? prev.difficulty;
      const autoFlipLocal = opts?.autoFlipLocal ?? prev.autoFlipLocal;
      const initialFlip = mode === 'pve' ? playerSide === 'black' : false;

      soundEngine.playNewGame();

      set({
        ...createInitialSlices(),
        mode,
        playerSide,
        difficulty,
        autoFlipLocal,
        boardFlipped: initialFlip,
        setupModalOpen: false,
      });

      if (mode === 'pve' && playerSide === 'black') {
        scheduleChessAI(550);
      }
    },

    toggleTheme: () => set((s) => ({ theme: s.theme === 'dark' ? 'light' : 'dark' })),
    setCameraPreset: (cameraPreset) => set({ cameraPreset }),
    toggleBoardFlip: () => set((s) => ({ boardFlipped: !s.boardFlipped })),
    setActionCamEnabled: (actionCamEnabled) => set({ actionCamEnabled }),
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
      const nextDying = st.dyingPieces.filter((d) => now < d.startedAt + d.durationMs + 140);
      if (nextDying.length !== st.dyingPieces.length) changed = true;

      const nextVfx = st.vfxEvents.filter((v) => now < v.endAt + 140);
      if (nextVfx.length !== st.vfxEvents.length) changed = true;

      if (changed) {
        set({ activeAnim: nextAnim, dyingPieces: nextDying, vfxEvents: nextVfx });
      }
    },
  };
});
