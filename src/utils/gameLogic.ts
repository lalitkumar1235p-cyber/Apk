/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Candy, CandyType, BoardCell, LevelConfig, SpecialType } from '../types';

// Candy Type lists
export const CANDY_TYPES: CandyType[] = ['red', 'blue', 'green', 'yellow', 'purple', 'orange'];


export const CANDY_COLOR_MAP: Record<CandyType, { gradient: string; label: string; iconColor: string }> = {
  red: { gradient: 'from-rose-500 to-red-650 shadow-red-500/30', label: 'Heart', iconColor: 'text-rose-100' },
  blue: { gradient: 'from-sky-400 to-blue-600 shadow-blue-500/30', label: 'Droplet', iconColor: 'text-sky-100' },
  green: { gradient: 'from-emerald-400 to-green-600 shadow-green-500/30', label: 'Clover', iconColor: 'text-emerald-100' },
  yellow: { gradient: 'from-amber-300 to-yellow-500 shadow-yellow-500/30', label: 'Star', iconColor: 'text-amber-100' },
  purple: { gradient: 'from-fuchsia-500 to-purple-700 shadow-purple-500/30', label: 'Moon', iconColor: 'text-fuchsia-100' },
  orange: { gradient: 'from-orange-400 to-amber-600 shadow-orange-500/30', label: 'Sun', iconColor: 'text-orange-100' },
};

export function generateRandomId(): string {
  return Math.random().toString(36).substring(2, 11);
}

export function generateRandomCandy(forbiddenTypes: CandyType[] = []): Candy {
  const availableTypes = CANDY_TYPES.filter(t => !forbiddenTypes.includes(t));
  const chosenType = availableTypes[Math.floor(Math.random() * availableTypes.length)];
  return {
    id: generateRandomId(),
    type: chosenType,
    special: 'none',
  };
}

/**
 * Initializes a new game board for the level.
 * Prevents starting match-3s so players start on a fair, interactive grid.
 */
export function createInitialBoard(level: LevelConfig): BoardCell[][] {
  const { gridRows, gridCols, emptySpaces = [], blockers = [], jellies = [] } = level;

  // Helper arrays for fast coordinate lookup
  const isEmpty = (r: number, c: number) =>
    emptySpaces.some(coord => coord.row === r && coord.col === c);
  const isBlocked = (r: number, c: number) =>
    blockers.some(coord => coord.row === r && coord.col === c);
  const isJelly = (r: number, c: number) =>
    jellies.some(coord => coord.row === r && coord.col === c);

  const board: BoardCell[][] = [];

  for (let r = 0; r < gridRows; r++) {
    const rowCells: BoardCell[] = [];
    for (let c = 0; c < gridCols; c++) {
      const emptySpace = isEmpty(r, c);
      const blocked = isBlocked(r, c);
      const jellee = isJelly(r, c);

      let candyRef: Candy | null = null;

      if (!emptySpace && !blocked) {
        // Generate candy, preventing pre-existing matches
        let forbidden: CandyType[] = [];
        let attempts = 0;

        while (attempts < 20) {
          const tempCandy = generateRandomCandy(forbidden);
          
          // Check horizontal match-3
          const matchesHorizontal =
            c >= 2 &&
            rowCells[c - 1]?.candy?.type === tempCandy.type &&
            rowCells[c - 2]?.candy?.type === tempCandy.type;

          // Check vertical match-3
          const matchesVertical =
            r >= 2 &&
            board[r - 1][c]?.candy?.type === tempCandy.type &&
            board[r - 2][c]?.candy?.type === tempCandy.type;

          if (!matchesHorizontal && !matchesVertical) {
            candyRef = tempCandy;
            break;
          }

          // If match found, forbid this candy type and retry
          forbidden.push(tempCandy.type);
          if (forbidden.length >= CANDY_TYPES.length) {
            // Reset if we exhausted all options (highly unlikely)
            forbidden = [];
          }
          attempts++;
        }

        // Fallback
        if (!candyRef) {
          candyRef = generateRandomCandy();
        }
      }

      rowCells.push({
        row: r,
        col: c,
        candy: candyRef,
        hasJelly: jellee,
        isBlocked: blocked,
        isEmptySpace: emptySpace,
      });
    }
    board.push(rowCells);
  }

  return board;
}

/**
 * Returns whether swap is adjacent
 */
export function isAdjacent(r1: number, c1: number, r2: number, c2: number): boolean {
  const rowDiff = Math.abs(r1 - r2);
  const colDiff = Math.abs(c1 - c2);
  return (rowDiff === 1 && colDiff === 0) || (rowDiff === 0 && colDiff === 1);
}

interface MatchResult {
  matchedCoords: { row: number; col: number }[];
  specialsToCreate: { row: number; col: number; type: CandyType; special: SpecialType }[];
}

/**
 * Scans the board to find matches.
 * Standard Match Rules:
 *   - 3 same colors in a row: match standard
 *   - 4 same colors horizontally: striped vertical (clears col)
 *   - 4 same colors vertically: striped horizontal (clears row)
 *   - 5 same colors in a line: Color Bomb
 *   - L-shape or T-shape match of same color: Wrapped candy
 * 
 * Also triggers cascade explosions recursively if any special candies are within matched list.
 */
export function scanAndFindMatches(
  board: BoardCell[][],
  swappedFrom?: { row: number; col: number },
  swappedTo?: { row: number; col: number }
): MatchResult {
  const rows = board.length;
  const cols = board[0].length;

  const hMatches: { row: number; col: number }[][] = [];
  const vMatches: { row: number; col: number }[][] = [];

  // 1. Scan Horizontal
  for (let r = 0; r < rows; r++) {
    let currentMatch: { row: number; col: number }[] = [];
    for (let c = 0; c < cols; c++) {
      const cell = board[r][c];
      if (cell.isEmptySpace || cell.isBlocked || !cell.candy) {
        if (currentMatch.length >= 3) hMatches.push([...currentMatch]);
        currentMatch = [];
        continue;
      }

      if (currentMatch.length === 0) {
        currentMatch.push({ row: r, col: c });
      } else {
        const prevCell = board[r][c - 1];
        if (prevCell.candy && prevCell.candy.type === cell.candy.type) {
          currentMatch.push({ row: r, col: c });
        } else {
          if (currentMatch.length >= 3) hMatches.push([...currentMatch]);
          currentMatch = [{ row: r, col: c }];
        }
      }
    }
    if (currentMatch.length >= 3) hMatches.push([...currentMatch]);
  }

  // 2. Scan Vertical
  for (let c = 0; c < cols; c++) {
    let currentMatch: { row: number; col: number }[] = [];
    for (let r = 0; r < rows; r++) {
      const cell = board[r][c];
      if (cell.isEmptySpace || cell.isBlocked || !cell.candy) {
        if (currentMatch.length >= 3) vMatches.push([...currentMatch]);
        currentMatch = [];
        continue;
      }

      if (currentMatch.length === 0) {
        currentMatch.push({ row: r, col: c });
      } else {
        const prevCell = board[r - 1][c];
        if (prevCell.candy && prevCell.candy.type === cell.candy.type) {
          currentMatch.push({ row: r, col: c });
        } else {
          if (currentMatch.length >= 3) vMatches.push([...currentMatch]);
          currentMatch = [{ row: r, col: c }];
        }
      }
    }
    if (currentMatch.length >= 3) vMatches.push([...currentMatch]);
  }

  // Group indices of matching cells
  const matchedSet = new Set<string>();
  const addMatch = (coord: { row: number; col: number }) => matchedSet.add(`${coord.row},${coord.col}`);

  // Put results together
  const specialsToCreate: { row: number; col: number; type: CandyType; special: SpecialType }[] = [];

  // Determine where to spawn a special candy. Prefer swapped position.
  const decideSpawnLocation = (matchList: { row: number; col: number }[]): { row: number; col: number } => {
    if (swappedFrom && matchList.some(m => m.row === swappedFrom.row && m.col === swappedFrom.col)) {
      return swappedFrom;
    }
    if (swappedTo && matchList.some(m => m.row === swappedTo.row && m.col === swappedTo.col)) {
      return swappedTo;
    }
    // Default to center of the match
    return matchList[Math.floor(matchList.length / 2)];
  };

  // Process horizontal matches for specials
  hMatches.forEach(match => {
    match.forEach(addMatch);
    if (match.length === 4) {
      const spawn = decideSpawnLocation(match);
      const cell = board[spawn.row][spawn.col];
      if (cell.candy) {
        specialsToCreate.push({
          row: spawn.row,
          col: spawn.col,
          type: cell.candy.type,
          special: 'striped-v', // Horizontal match of 4 generates vertical striped
        });
      }
    } else if (match.length >= 5) {
      const spawn = decideSpawnLocation(match);
      const cell = board[spawn.row][spawn.col];
      if (cell.candy) {
        specialsToCreate.push({
          row: spawn.row,
          col: spawn.col,
          type: cell.candy.type,
          special: 'color-bomb',
        });
      }
    }
  });

  // Process vertical matches for specials
  vMatches.forEach(match => {
    match.forEach(addMatch);
    if (match.length === 4) {
      const spawn = decideSpawnLocation(match);
      const cell = board[spawn.row][spawn.col];
      if (cell.candy) {
        specialsToCreate.push({
          row: spawn.row,
          col: spawn.col,
          type: cell.candy.type,
          special: 'striped-h', // Vertical match of 4 generates horizontal striped
        });
      }
    } else if (match.length >= 5) {
      const spawn = decideSpawnLocation(match);
      const cell = board[spawn.row][spawn.col];
      if (cell.candy) {
        specialsToCreate.push({
          row: spawn.row,
          col: spawn.col,
          type: cell.candy.type,
          special: 'color-bomb',
        });
      }
    }
  });

  // Check for wrapped candy (intercept of hMatch and vMatch of same candy type)
  // If a coordinate is in BOTH a horizontal and vertical match of same color, it's an L/T shape!
  for (const hMatch of hMatches) {
    const hColor = board[hMatch[0].row][hMatch[0].col].candy?.type;
    for (const vMatch of vMatches) {
      const vColor = board[vMatch[0].row][vMatch[0].col].candy?.type;
      if (hColor && vColor && hColor === vColor) {
        // Find common intersection coordinate
        const intersect = hMatch.find(hNode =>
          vMatch.some(vNode => vNode.row === hNode.row && vNode.col === hNode.col)
        );
        if (intersect) {
          specialsToCreate.push({
            row: intersect.row,
            col: intersect.col,
            type: hColor,
            special: 'wrapped',
          });
        }
      }
    }
  }

  // Convert Set back to coordinates array
  const baseMatchedCoords: { row: number; col: number }[] = Array.from(matchedSet).map(key => {
    const [r, c] = key.split(',').map(Number);
    return { row: r, col: c };
  });

  if (baseMatchedCoords.length === 0) {
    return { matchedCoords: [], specialsToCreate: [] };
  }

  // 3. Chain reaction of special candy explosions!
  // If any matched cell contains a special candy, it triggers additional destruction.
  const fullyExplodedSet = new Set<string>();
  const queue = [...baseMatchedCoords];

  // Populate queue initial set
  baseMatchedCoords.forEach(c => fullyExplodedSet.add(`${c.row},${c.col}`));

  while (queue.length > 0) {
    const current = queue.shift()!;
    const cell = board[current.row][current.col];
    if (!cell || !cell.candy || cell.isEmptySpace || cell.isBlocked) continue;

    const special = cell.candy.special;
    if (special === 'none') continue;

    if (special === 'striped-h') {
      // Explode whole row
      for (let c = 0; c < cols; c++) {
        const targetKey = `${current.row},${c}`;
        if (!fullyExplodedSet.has(targetKey) && !board[current.row][c].isEmptySpace) {
          fullyExplodedSet.add(targetKey);
          queue.push({ row: current.row, col: c });
        }
      }
    } else if (special === 'striped-v') {
      // Explode whole column
      for (let r = 0; r < rows; r++) {
        const targetKey = `${r},${current.col}`;
        if (!fullyExplodedSet.has(targetKey) && !board[r][current.col].isEmptySpace) {
          fullyExplodedSet.add(targetKey);
          queue.push({ row: r, col: current.col });
        }
      }
    } else if (special === 'wrapped') {
      // Explode 3x3 surrounding
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = current.row + dr;
          const nc = current.col + dc;
          if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
            const targetKey = `${nr},${nc}`;
            if (!fullyExplodedSet.has(targetKey) && !board[nr][nc].isEmptySpace) {
              fullyExplodedSet.add(targetKey);
              queue.push({ row: nr, col: nc });
            }
          }
        }
      }
    } else if (special === 'color-bomb') {
      // Color-bomb matched on line clears random color or matching group
      const matchedColor = cell.candy.type;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const tCell = board[r][c];
          if (tCell.candy && tCell.candy.type === matchedColor && !tCell.isEmptySpace) {
            const targetKey = `${r},${c}`;
            if (!fullyExplodedSet.has(targetKey)) {
              fullyExplodedSet.add(targetKey);
              queue.push({ row: r, col: c });
            }
          }
        }
      }
    }
  }

  const finalMatchedCoords = Array.from(fullyExplodedSet).map(key => {
    const [r, c] = key.split(',').map(Number);
    return { row: r, col: c };
  });

  return {
    matchedCoords: finalMatchedCoords,
    specialsToCreate,
  };
}

/**
 * Handle Color Bomb Swap: Special event when a color bomb swaps with ANY normal candy.
 * It destroys all candies of that swapped candy's color.
 * Swapping two color bombs clears the whole board!
 */
export function processColorBombSwap(
  board: BoardCell[][],
  bombR: number,
  bombC: number,
  targetR: number,
  targetC: number
): { matchedCoords: { row: number; col: number }[] } {
  const rows = board.length;
  const cols = board[0].length;
  const bombCell = board[bombR][bombC];
  const targetCell = board[targetR][targetC];

  if (!bombCell.candy || !targetCell.candy) {
    return { matchedCoords: [] };
  }

  const matchedSet = new Set<string>();
  matchedSet.add(`${bombR},${bombC}`);
  matchedSet.add(`${targetR},${targetC}`);

  // Double color bomb swap: wipe the board!
  if (bombCell.candy.special === 'color-bomb' && targetCell.candy.special === 'color-bomb') {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cell = board[r][c];
        if (!cell.isEmptySpace && cell.candy) {
          matchedSet.add(`${r},${c}`);
        }
      }
    }
  } else {
    // Single color bomb swap with target match type
    const colorToClear = targetCell.candy.special === 'color-bomb' ? bombCell.candy.type : targetCell.candy.type;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cell = board[r][c];
        if (!cell.isEmptySpace && cell.candy && cell.candy.type === colorToClear) {
          matchedSet.add(`${r},${c}`);
        }
      }
    }
  }

  // Process recursive special candy chain explosions for the custom-triggered list
  const fullyExplodedSet = new Set<string>();
  const queue = Array.from(matchedSet).map(key => {
    const [r, c] = key.split(',').map(Number);
    fullyExplodedSet.add(key);
    return { row: r, col: c };
  });

  while (queue.length > 0) {
    const current = queue.shift()!;
    const cell = board[current.row][current.col];
    if (!cell || !cell.candy || cell.isEmptySpace || cell.isBlocked) continue;

    const special = cell.candy.special;
    if (special === 'striped-h') {
      for (let c = 0; c < cols; c++) {
        const targetKey = `${current.row},${c}`;
        if (!fullyExplodedSet.has(targetKey) && !board[current.row][c].isEmptySpace) {
          fullyExplodedSet.add(targetKey);
          queue.push({ row: current.row, col: c });
        }
      }
    } else if (special === 'striped-v') {
      for (let r = 0; r < rows; r++) {
        const targetKey = `${r},${current.col}`;
        if (!fullyExplodedSet.has(targetKey) && !board[r][current.col].isEmptySpace) {
          fullyExplodedSet.add(targetKey);
          queue.push({ row: r, col: current.col });
        }
      }
    } else if (special === 'wrapped') {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = current.row + dr;
          const nc = current.col + dc;
          if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
            const targetKey = `${nr},${nc}`;
            if (!fullyExplodedSet.has(targetKey) && !board[nr][nc].isEmptySpace) {
              fullyExplodedSet.add(targetKey);
              queue.push({ row: nr, col: nc });
            }
          }
        }
      }
    }
  }

  const finalMatchedCoords = Array.from(fullyExplodedSet).map(key => {
    const [r, c] = key.split(',').map(Number);
    return { row: r, col: c };
  });

  return { matchedCoords: finalMatchedCoords };
}

/**
 * Handle Jelly and Blockers during a match explosion at coords.
 * Returns:
 *   - index of jellies cleared
 *   - index of blockers destroyed
 */
export function clearObstaclesAtMatches(
  board: BoardCell[][],
  matchedCoords: { row: number; col: number }[]
): {
  clearedJelliesCount: number;
  destroyedBlockersCount: number;
  newBoard: BoardCell[][];
} {
  const rows = board.length;
  const cols = board[0].length;
  let clearedJelliesCount = 0;
  let destroyedBlockersCount = 0;

  // Clone board
  const newBoard = board.map(row => row.map(cell => ({ ...cell })));

  // 1. Clear jellies under directly matched candies
  matchedCoords.forEach(({ row, col }) => {
    if (newBoard[row] && newBoard[row][col]) {
      if (newBoard[row][col].hasJelly) {
        newBoard[row][col].hasJelly = false;
        clearedJelliesCount++;
      }
    }
  });

  // 2. Destroy chocolate blockers adjacent to matches
  const blockerSetToDestroy = new Set<string>();

  matchedCoords.forEach(({ row, col }) => {
    const directions = [
      { r: -1, c: 0 }, { r: 1, c: 0 }, { r: 0, c: -1 }, { r: 0, c: 1 }
    ];
    directions.forEach(({ r, c }) => {
      const nr = row + r;
      const nc = col + c;
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
        const neighbor = newBoard[nr][nc];
        if (neighbor && neighbor.isBlocked && !neighbor.isEmptySpace) {
          blockerSetToDestroy.add(`${nr},${nc}`);
        }
      }
    });
  });

  blockerSetToDestroy.forEach(key => {
    const [r, c] = key.split(',').map(Number);
    newBoard[r][c].isBlocked = false;
    destroyedBlockersCount++;
  });

  return {
    clearedJelliesCount,
    destroyedBlockersCount,
    newBoard,
  };
}

/**
 * Gravity Stage:
 * 1. Clears out all candies at matched coords.
 * 2. Spawns specials in their target cells first.
 * 3. Applies gravity, forcing candies above to slide down into empty cells.
 * 4. Spawns fresh random candies in top columns.
 * Returns the new board and a list of movements/spawns for nice animation support.
 */
export function applyGravityAndRefill(
  board: BoardCell[][],
  matchedCoords: { row: number; col: number }[],
  specialsToCreate: { row: number; col: number; type: CandyType; special: SpecialType }[]
): BoardCell[][] {
  const rows = board.length;
  const cols = board[0].length;

  // Clone board
  const nextBoard = board.map(row => row.map(cell => ({ ...cell })));

  // Clear candy at matched positions
  matchedCoords.forEach(({ row, col }) => {
    if (nextBoard[row] && nextBoard[row][col]) {
      nextBoard[row][col].candy = null;
    }
  });

  // Spawn special candies in designated places (if they aren't empty/blocked)
  specialsToCreate.forEach(({ row, col, type, special }) => {
    if (nextBoard[row] && nextBoard[row][col] && !nextBoard[row][col].isEmptySpace && !nextBoard[row][col].isBlocked) {
      nextBoard[row][col].candy = {
        id: generateRandomId(),
        type,
        special,
      };
    }
  });

  // Apply vertical slide down for each column
  for (let c = 0; c < cols; c++) {
    // Collect active candies in column from bottom to top
    const columnCandies: Candy[] = [];
    for (let r = rows - 1; r >= 0; r--) {
      const cell = nextBoard[r][c];
      if (!cell.isEmptySpace && !cell.isBlocked && cell.candy) {
        columnCandies.push(cell.candy);
      }
    }

    // Distribute them back starting from the bottom cell upwards which is swap-ready
    let pointer = 0;
    for (let r = rows - 1; r >= 0; r--) {
      const cell = nextBoard[r][c];
      if (!cell.isEmptySpace && !cell.isBlocked) {
        if (pointer < columnCandies.length) {
          cell.candy = columnCandies[pointer];
          pointer++;
        } else {
          // Empty, so generate a completely new candy!
          cell.candy = generateRandomCandy();
        }
      }
    }
  }

  return nextBoard;
}

/**
 * Direct Power-up: Lollipop Hammer
 * Smashes a single cell - clears candy, broke blocker or clears jelly.
 */
export function applyLollipopHammer(board: BoardCell[][], r: number, c: number): {
  newBoard: BoardCell[][];
  cleared: boolean;
} {
  const nextBoard = board.map(row => row.map(cell => ({ ...cell })));
  const cell = nextBoard[r][c];
  if (cell.isEmptySpace) return { newBoard: board, cleared: false };

  let cleared = false;
  if (cell.isBlocked) {
    cell.isBlocked = false;
    cleared = true;
  } else {
    if (cell.candy) {
      cell.candy = null;
      cleared = true;
    }
    if (cell.hasJelly) {
      cell.hasJelly = false;
      cleared = true;
    }
  }

  return { newBoard: nextBoard, cleared };
}

/**
 * Direct Power-up: Striped Blast
 * Simulates striped explosion in row/col on chosen candy.
 */
export function applyStripedBlastPowerup(board: BoardCell[][], r: number, c: number, type: 'h' | 'v'): {
  newBoard: BoardCell[][];
  matched: { row: number; col: number }[];
} {
  const cell = board[r][c];
  if (cell.isEmptySpace || !cell.candy) return { newBoard: board, matched: [] };

  const matchedSet = new Set<string>();
  const rows = board.length;
  const cols = board[0].length;

  if (type === 'h') {
    for (let colIdx = 0; colIdx < cols; colIdx++) {
      if (!board[r][colIdx].isEmptySpace) matchedSet.add(`${r},${colIdx}`);
    }
  } else {
    for (let rowIdx = 0; rowIdx < rows; rowIdx++) {
      if (!board[rowIdx][c].isEmptySpace) matchedSet.add(`${rowIdx},${c}`);
    }
  }

  const matched = Array.from(matchedSet).map(key => {
    const [row, col] = key.split(',').map(Number);
    return { row, col };
  });

  return { newBoard: board, matched };
}
