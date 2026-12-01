import { BoardGrid, Piece, PieceType, Side } from './types';

export const BOARD_ROWS = 10;
export const BOARD_COLS = 9;

export interface PieceMeta {
  type: PieceType;
  nameVi: string;
  shortVi: string;
  charRed: string;
  charBlack: string;
  baseValue: number;
  description: string;
}

export const PIECE_META: Record<PieceType, PieceMeta> = {
  general: {
    type: 'general',
    nameVi: 'Tướng',
    shortVi: 'Tg',
    charRed: '帥',
    charBlack: '將',
    baseValue: 10000,
    description: 'Đi 1 ô ngang/dọc trong Cửu Cung. Hai Tướng không được đối mặt.',
  },
  advisor: {
    type: 'advisor',
    nameVi: 'Sĩ',
    shortVi: 'S',
    charRed: '仕',
    charBlack: '士',
    baseValue: 220,
    description: 'Đi chéo 1 ô trong phạm vi Cửu Cung bảo vệ Tướng.',
  },
  elephant: {
    type: 'elephant',
    nameVi: 'Tượng',
    shortVi: 'T',
    charRed: '相',
    charBlack: '象',
    baseValue: 230,
    description: 'Đi chéo 2 ô, không qua sông, bị cản nếu mắt Tượng có quân.',
  },
  horse: {
    type: 'horse',
    nameVi: 'Mã',
    shortVi: 'M',
    charRed: '傌',
    charBlack: '馬',
    baseValue: 450,
    description: 'Đi hình chữ nhật (1 thẳng + 1 chéo), bị cản chân nếu ô kề có quân.',
  },
  chariot: {
    type: 'chariot',
    nameVi: 'Xe',
    shortVi: 'X',
    charRed: '俥',
    charBlack: '車',
    baseValue: 1000,
    description: 'Đi ngang hoặc dọc không giới hạn ô, chủ lực mạnh nhất.',
  },
  cannon: {
    type: 'cannon',
    nameVi: 'Pháo',
    shortVi: 'P',
    charRed: '炮',
    charBlack: '砲',
    baseValue: 500,
    description: 'Đi như Xe nhưng khi ăn quân phải nhảy qua đúng 1 quân ngòi.',
  },
  soldier: {
    type: 'soldier',
    nameVi: 'Binh',
    shortVi: 'B',
    charRed: '兵',
    charBlack: '卒',
    baseValue: 110,
    description: 'Tiến thẳng 1 ô; sau khi qua sông có thể đi ngang 1 ô.',
  },
};

export function getPieceChar(type: PieceType, side: Side): string {
  return side === 'red' ? PIECE_META[type].charRed : PIECE_META[type].charBlack;
}

export function getPieceNameVi(type: PieceType, side: Side): string {
  if (type === 'soldier') return side === 'red' ? 'Binh' : 'Tốt';
  if (type === 'general') return side === 'red' ? 'Soái' : 'Tướng';
  return PIECE_META[type].nameVi;
}

export function oppositeSide(side: Side): Side {
  return side === 'red' ? 'black' : 'red';
}

export function createInitialBoard(): BoardGrid {
  const grid: BoardGrid = Array.from({ length: BOARD_ROWS }, () =>
    Array.from({ length: BOARD_COLS }, () => null)
  );

  const counters: Record<string, number> = {};
  const put = (side: Side, type: PieceType, row: number, col: number) => {
    const key = `${side}_${type}`;
    counters[key] = (counters[key] ?? 0) + 1;
    const piece: Piece = {
      id: `${key}_${counters[key]}`,
      side,
      type,
      row,
      col,
    };
    grid[row][col] = piece;
  };

  // Black (top, rows 0..4)
  put('black', 'chariot', 0, 0);
  put('black', 'horse', 0, 1);
  put('black', 'elephant', 0, 2);
  put('black', 'advisor', 0, 3);
  put('black', 'general', 0, 4);
  put('black', 'advisor', 0, 5);
  put('black', 'elephant', 0, 6);
  put('black', 'horse', 0, 7);
  put('black', 'chariot', 0, 8);
  put('black', 'cannon', 2, 1);
  put('black', 'cannon', 2, 7);
  for (const c of [0, 2, 4, 6, 8]) {
    put('black', 'soldier', 3, c);
  }

  // Red (bottom, rows 5..9)
  put('red', 'chariot', 9, 0);
  put('red', 'horse', 9, 1);
  put('red', 'elephant', 9, 2);
  put('red', 'advisor', 9, 3);
  put('red', 'general', 9, 4);
  put('red', 'advisor', 9, 5);
  put('red', 'elephant', 9, 6);
  put('red', 'horse', 9, 7);
  put('red', 'chariot', 9, 8);
  put('red', 'cannon', 7, 1);
  put('red', 'cannon', 7, 7);
  for (const c of [0, 2, 4, 6, 8]) {
    put('red', 'soldier', 6, c);
  }

  return grid;
}

export function cloneBoard(board: BoardGrid): BoardGrid {
  return board.map((row) => row.map((p) => (p ? { ...p } : null)));
}

export function getAllPieces(board: BoardGrid): Piece[] {
  const res: Piece[] = [];
  for (let r = 0; r < BOARD_ROWS; r++) {
    for (let c = 0; c < BOARD_COLS; c++) {
      const p = board[r][c];
      if (p) res.push(p);
    }
  }
  return res;
}

export function boardToPositionKey(board: BoardGrid, turn: Side): string {
  const codeMap: Record<PieceType, string> = {
    general: 'k',
    advisor: 'a',
    elephant: 'e',
    horse: 'h',
    chariot: 'r',
    cannon: 'c',
    soldier: 'p',
  };
  let out = turn === 'red' ? 'r:' : 'b:';
  for (let r = 0; r < BOARD_ROWS; r++) {
    let empty = 0;
    for (let c = 0; c < BOARD_COLS; c++) {
      const p = board[r][c];
      if (!p) {
        empty++;
      } else {
        if (empty > 0) {
          out += empty;
          empty = 0;
        }
        const ch = codeMap[p.type];
        out += p.side === 'red' ? ch.toUpperCase() : ch;
      }
    }
    if (empty > 0) out += empty;
    if (r < BOARD_ROWS - 1) out += '/';
  }
  return out;
}
