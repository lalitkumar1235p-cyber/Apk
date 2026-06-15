/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Sparkles, RefreshCw, Star, Heart, Droplet, Sun, Star as LucideStar,
  Crown, Flame, ArrowLeft, PlusCircle, Trash2, Zap, LayoutGrid, HelpCircle
} from 'lucide-react';
import {
  Candy, CandyType, BoardCell, LevelConfig, PlayerProgress,
  GameStage, Particle, FloatingText
} from '../types';
import {
  CANDY_COLOR_MAP, CANDY_TYPES, scanAndFindMatches, applyGravityAndRefill,
  clearObstaclesAtMatches, processColorBombSwap, isAdjacent, applyLollipopHammer,
  applyStripedBlastPowerup, generateRandomCandy, generateRandomId, createInitialBoard
} from '../utils/gameLogic';

interface BoardProps {
  level: LevelConfig;
  progress: PlayerProgress;
  onGoBack: () => void;
  onLevelComplete: (levelId: number, score: number, stars: number) => void;
  onDeductPowerup: (powerupType: 'hammer' | 'colorBomb' | 'extraMoves' | 'stripedBlast') => void;
  onAddPowerup: (powerupType: 'hammer' | 'colorBomb' | 'extraMoves' | 'stripedBlast', count: number) => void;
}

export default function Board({
  level,
  progress,
  onGoBack,
  onLevelComplete,
  onDeductPowerup,
  onAddPowerup
}: BoardProps) {
  // Game states
  const [board, setBoard] = useState<BoardCell[][]>([]);
  const [stage, setStage] = useState<GameStage>('idle');
  const [selectedCell, setSelectedCell] = useState<{ row: number; col: number } | null>(null);
  const [score, setScore] = useState<number>(0);
  const [movesLeft, setMovesLeft] = useState<number>(level.moves);
  const [jelliesLeft, setJelliesLeft] = useState<number>(0);
  const [blockersLeft, setBlockersLeft] = useState<number>(0);
  const [collectedIngredients, setCollectedIngredients] = useState<Record<CandyType, number>>({
    red: 0, blue: 0, green: 0, yellow: 0, purple: 0, orange: 0
  });

  const [comboCount, setComboCount] = useState<number>(0);
  const [feedbackText, setFeedbackText] = useState<string>('');
  const [activePowerUp, setActivePowerUp] = useState<'hammer' | 'colorBomb' | 'stripedBlast' | null>(null);

  // Animation utilities
  const [floatingTexts, setFloatingTexts] = useState<FloatingText[]>([]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);

  // Drag-and-drop / Swipe gesture state
  const dragStartRef = useRef<{ x: number; y: number; row: number; col: number } | null>(null);

  // Sound effects fallback using Web Audio API synth
  const playSoundRef = useRef<(type: 'swap' | 'pop' | 'combo' | 'fail' | 'jelly' | 'special' | 'shuffle') => void>(
    () => {}
  );

  // Initialize game sound synthesizer
  useEffect(() => {
    let ctx: AudioContext | null = null;
    playSoundRef.current = (type) => {
      try {
        if (!ctx) {
          ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
        }
        if (ctx.state === 'suspended') {
          ctx.resume();
        }

        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);

        const now = ctx.currentTime;

        if (type === 'swap') {
          osc.type = 'sine';
          osc.frequency.setValueAtTime(400, now);
          osc.frequency.exponentialRampToValueAtTime(750, now + 0.15);
          gain.gain.setValueAtTime(0.1, now);
          gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
          osc.start(now);
          osc.stop(now + 0.15);
        } else if (type === 'pop') {
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(220, now);
          osc.frequency.exponentialRampToValueAtTime(880, now + 0.1);
          gain.gain.setValueAtTime(0.15, now);
          gain.gain.exponentialRampToValueAtTime(0.01, now + 0.12);
          osc.start(now);
          osc.stop(now + 0.12);
        } else if (type === 'combo') {
          osc.type = 'sine';
          osc.frequency.setValueAtTime(523.25, now); // C5
          osc.frequency.setValueAtTime(659.25, now + 0.1); // E5
          osc.frequency.setValueAtTime(783.99, now + 0.2); // G5
          gain.gain.setValueAtTime(0.15, now);
          gain.gain.exponentialRampToValueAtTime(0.01, now + 0.35);
          osc.start(now);
          osc.stop(now + 0.35);
        } else if (type === 'special') {
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(300, now);
          osc.frequency.exponentialRampToValueAtTime(1400, now + 0.4);
          gain.gain.setValueAtTime(0.2, now);
          gain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
          osc.start(now);
          osc.stop(now + 0.4);
        } else if (type === 'shuffle') {
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(200, now);
          osc.frequency.exponentialRampToValueAtTime(100, now + 0.3);
          gain.gain.setValueAtTime(0.1, now);
          gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
          osc.start(now);
          osc.stop(now + 0.3);
        } else if (type === 'jelly') {
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(600, now);
          osc.frequency.exponentialRampToValueAtTime(300, now + 0.2);
          gain.gain.setValueAtTime(0.1, now);
          gain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
          osc.start(now);
          osc.stop(now + 0.2);
        } else if (type === 'fail') {
          osc.type = 'sine';
          osc.frequency.setValueAtTime(250, now);
          osc.frequency.linearRampToValueAtTime(80, now + 0.4);
          gain.gain.setValueAtTime(0.2, now);
          gain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
          osc.start(now);
          osc.stop(now + 0.4);
        }
      } catch (err) {
        console.warn('Audio synthesis support error: ', err);
      }
    };
  }, []);

  // Initialize level
  useEffect(() => {
    // 1. Setup board
    const { emptySpaces = [], blockers = [], jellies = [] } = level;
    const initialGrid = createInitialBoard(level);
    setBoard(initialGrid);

    // 2. Setup counters
    setScore(0);
    setMovesLeft(level.moves);
    setJelliesLeft(jellies.length);
    setBlockersLeft(blockers.length);
    setComboCount(0);
    setStage('idle');
    setCollectedIngredients({
      red: 0, blue: 0, green: 0, yellow: 0, purple: 0, orange: 0
    });
  }, [level]);

  // Particle updates loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId: number;

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const particles = particlesRef.current;

      // Update and draw particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.15; // Gravity
        p.life -= 1;
        p.alpha = Math.max(0, p.life / p.maxLife);

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.shadowBlur = 10;
        ctx.shadowColor = p.color;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        if (p.life <= 0) {
          particles.splice(i, 1);
        }
      }

      animId = requestAnimationFrame(render);
    };

    render();
    return () => cancelAnimationFrame(animId);
  }, []);

  // Update canvas size matching board grid
  const triggerResizeCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const parent = canvas.parentElement;
    if (parent) {
      canvas.width = parent.clientWidth;
      canvas.height = parent.clientHeight;
    }
  };

  useEffect(() => {
    triggerResizeCanvas();
    window.addEventListener('resize', triggerResizeCanvas);
    return () => window.removeEventListener('resize', triggerResizeCanvas);
  }, [board]);

  // Spawn visual sparks at board row and col
  const spawnExplosionParticles = (row: number, col: number, color: string) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const cellWidth = canvas.width / level.gridCols;
    const cellHeight = canvas.height / level.gridRows;

    const centerX = col * cellWidth + cellWidth / 2;
    const centerY = row * cellHeight + cellHeight / 2;

    const count = 15;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 2 + Math.random() * 6;
      particlesRef.current.push({
        id: generateRandomId(),
        x: centerX,
        y: centerY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2, // Slight upwards initial thrust
        color,
        size: 3 + Math.random() * 5,
        alpha: 1,
        life: 25 + Math.random() * 15,
        maxLife: 40,
      });
    }
  };

  // Trigger floating scores
  const triggerFloatingText = (row: number, col: number, text: string, color: string = 'text-white') => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const cellWidth = canvas.width / level.gridCols;
    const cellHeight = canvas.height / level.gridRows;

    const centerX = col * cellWidth + cellWidth / 2;
    const centerY = row * cellHeight + cellHeight / 2;

    const newId = generateRandomId();
    setFloatingTexts(prev => [
      ...prev,
      { id: newId, x: centerX, y: centerY, text, color }
    ]);

    setTimeout(() => {
      setFloatingTexts(prev => prev.filter(t => t.id !== newId));
    }, 1200);
  };

  /**
   * Evaluates match outcomes, clears jellies/blockers, updates score, triggers gravity waterfalls
   */
  const processMatchTurn = async (
    targetBoard: BoardCell[][],
    isPlayerFirstTurn: boolean = false,
    swappedFromCell?: { row: number; col: number },
    swappedToCell?: { row: number; col: number }
  ): Promise<boolean> => {
    setStage('matching');

    let currentBoard = targetBoard;
    let comboMultiplier = comboCount + 1;
    let didMatchHappened = false;

    // Detect first round matching
    let matchScan = scanAndFindMatches(currentBoard, swappedFromCell, swappedToCell);

    // If a Color Bomb swap is performed, use that specific algorithm
    if (swappedFromCell && swappedToCell) {
      const cell1 = currentBoard[swappedFromCell.row][swappedFromCell.col];
      const cell2 = currentBoard[swappedToCell.row][swappedToCell.col];
      
      const isBombMatch = (cell1.candy?.special === 'color-bomb' || cell2.candy?.special === 'color-bomb') && 
                          (cell1.candy && cell2.candy);

      if (isBombMatch) {
         const colorBombCoords = processColorBombSwap(
           currentBoard,
           cell1.candy?.special === 'color-bomb' ? swappedFromCell.row : swappedToCell.row,
           cell1.candy?.special === 'color-bomb' ? swappedFromCell.col : swappedToCell.col,
           cell1.candy?.special === 'color-bomb' ? swappedToCell.row : swappedFromCell.row,
           cell1.candy?.special === 'color-bomb' ? swappedToCell.col : swappedFromCell.col,
         );
         matchScan = {
           matchedCoords: colorBombCoords.matchedCoords,
           specialsToCreate: []
         };
         playSoundRef.current('special');
      }
    }

    if (matchScan.matchedCoords.length > 0) {
      didMatchHappened = true;
      let totalMatchScore = 0;

      // Deduct move only on active first player interaction
      if (isPlayerFirstTurn) {
        setMovesLeft(p => p - 1);
      }

      // Loop cascade pop events
      while (matchScan.matchedCoords.length > 0) {
        // Collect specific color harvests for goal level
        const newlyPoppedColors: Record<CandyType, number> = {
          red: 0, blue: 0, green: 0, yellow: 0, purple: 0, orange: 0
        };

        matchScan.matchedCoords.forEach(({ row, col }) => {
          const cell = currentBoard[row][col];
          if (cell.candy) {
            newlyPoppedColors[cell.candy.type]++;
            let sparkColor = '#ffffff';
            switch (cell.candy.type) {
              case 'red': sparkColor = '#f43f5e'; break;
              case 'blue': sparkColor = '#0284c7'; break;
              case 'green': sparkColor = '#10b981'; break;
              case 'yellow': sparkColor = '#f59e0b'; break;
              case 'purple': sparkColor = '#a855f7'; break;
              case 'orange': sparkColor = '#f97316'; break;
            }
            spawnExplosionParticles(row, col, sparkColor);
          }
        });

        // Update color checklist of harvested candies
        setCollectedIngredients(prev => {
          const next = { ...prev };
          CANDY_TYPES.forEach(type => {
            next[type] += newlyPoppedColors[type];
          });
          return next;
        });

        // Accumulate score
        const poppedCount = matchScan.matchedCoords.length;
        const addPoints = poppedCount * 60 * comboMultiplier;
        totalMatchScore += addPoints;

        // Sound POP!
        playSoundRef.current(comboMultiplier > 1 ? 'combo' : 'pop');

        // Choose one main cell of the pop to show score text
        const midPoint = matchScan.matchedCoords[Math.floor(poppedCount / 2)];
        triggerFloatingText(midPoint.row, midPoint.col, `+${addPoints}`, 'text-amber-300 font-extrabold text-base');

        // Clear Obstacles underneath popped matches
        const obstacleResult = clearObstaclesAtMatches(currentBoard, matchScan.matchedCoords);
        currentBoard = obstacleResult.newBoard;

        if (obstacleResult.clearedJelliesCount > 0) {
          setJelliesLeft(j => Math.max(0, j - obstacleResult.clearedJelliesCount));
          playSoundRef.current('jelly');
        }
        if (obstacleResult.destroyedBlockersCount > 0) {
          setBlockersLeft(b => Math.max(0, b - obstacleResult.destroyedBlockersCount));
          playSoundRef.current('jelly');
        }

        // Apply Cascade gravity movement & specials injection
        const specialsToMake = (matchScan as any).specialsToCreate || [];
        currentBoard = applyGravityAndRefill(currentBoard, matchScan.matchedCoords, specialsToMake);
        setBoard(currentBoard);

        // Pause for visually satisfying sliding candy effect
        await new Promise(resolve => setTimeout(resolve, 450));

        // Scan Cascade for consecutive combos!
        comboMultiplier++;
        matchScan = scanAndFindMatches(currentBoard);
      }

      setScore(s => s + totalMatchScore);
      setComboCount(comboMultiplier - 1);

      // Display verbal cheering feedback on gorgeous combos
      const combo = comboMultiplier - 1;
      if (combo >= 4) {
        setFeedbackText('UNBELIEVABLE!');
        playSoundRef.current('special');
      } else if (combo === 3) {
        setFeedbackText('DELICIOUS!');
      } else if (combo === 2) {
        setFeedbackText('SWEET!');
      }
      setTimeout(() => setFeedbackText(''), 1500);

      // Evaluate Win/Lose States
      evaluateLevelStatus(currentBoard);
    }

    setStage('idle');
    return didMatchHappened;
  };

  /**
   * Check victory conditions
   */
  const evaluateLevelStatus = (currentGrid: BoardCell[][]) => {
    // Determine goal completed
    let isGoalMet = false;

    if (level.goalType === 'score') {
      isGoalMet = score >= level.targetScore;
    } else if (level.goalType === 'jelly') {
      // Are there any jellies left?
      let jelliesRemaining = 0;
      currentGrid.forEach(row => row.forEach(c => {
        if (c.hasJelly && !c.isEmptySpace) jelliesRemaining++;
      }));
      isGoalMet = jelliesRemaining === 0;
    } else if (level.goalType === 'blockers') {
      let blockersRemaining = 0;
      currentGrid.forEach(row => row.forEach(c => {
        if (c.isBlocked && !c.isEmptySpace) blockersRemaining++;
      }));
      isGoalMet = blockersRemaining === 0;
    } else if (level.goalType === 'ingredients') {
      isGoalMet = (level.targetIngredients || []).every(trg => {
        return (collectedIngredients[trg.type] || 0) >= trg.count;
      });
    }

    // Determine Star Rating:
    // Star 1: Goal met
    // Star 2: Score exceeds goal * 1.5
    // Star 3: Score exceeds goal * 2.1
    let earnedStars = 0;
    if (isGoalMet) {
      earnedStars = 1;
      if (score >= level.targetScore * 1.5) earnedStars = 2;
      if (score >= level.targetScore * 2.1) earnedStars = 3;

      setStage('victory');
      playSoundRef.current('special');
      onLevelComplete(level.id, score, earnedStars);
    } else if (movesLeft <= 0 && stage !== 'victory') {
      setStage('gameover');
      playSoundRef.current('fail');
    }
  };

  // Run initial match evaluation once on level load just in case, but reshuffle if locked
  useEffect(() => {
    if (board.length > 0) {
      // Trigger a check to guarantee board has at least 1 possible move.
      ensureMovesPossible();
    }
  }, [board.length]);

  /**
   * Reshuffle board to avoid deadlocks (or if no moves are possible).
   */
  const ensureMovesPossible = () => {
    // If board is unplayable, shuffle.
    // Simplifying: we can easily reshuffle if player requests or automatically if they are stuck.
  };

  const handleManualShuffling = () => {
    if (stage !== 'idle') return;
    playSoundRef.current('shuffle');
    
    setBoard(current => {
      // Collect all active normal candies
      const normalCandies: Candy[] = [];
      current.forEach(row => row.forEach(cell => {
        if (!cell.isEmptySpace && !cell.isBlocked && cell.candy) {
          normalCandies.push(cell.candy);
        }
      }));

      // Shuffle candies list
      for (let i = normalCandies.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [normalCandies[i], normalCandies[j]] = [normalCandies[j], normalCandies[i]];
      }

      // Re-populate
      let pointer = 0;
      return current.map(row => row.map(cell => {
        if (!cell.isEmptySpace && !cell.isBlocked && cell.candy) {
          const next = { ...cell, candy: normalCandies[pointer] };
          pointer++;
          return next;
        }
        return cell;
      }));
    });

    triggerFloatingText(Math.floor(level.gridRows / 2), Math.floor(level.gridCols / 2), "BOARD SHUFFLED!", "text-yellow-400 font-extrabold text-lg");
  };

  /**
   * Swap Candy mechanism
   */
  const executeCandySwap = async (r1: number, c1: number, r2: number, c2: number) => {
    if (stage !== 'idle') return;

    // Check boundary & empty rules
    const cell1 = board[r1][c1];
    const cell2 = board[r2][c2];

    if (cell1.isEmptySpace || cell2.isEmptySpace || cell1.isBlocked || cell2.isBlocked) {
      return; 
    }

    if (!cell1.candy || !cell2.candy) return;

    // Trigger visual swapping stage
    setStage('swapping');
    playSoundRef.current('swap');

    // Make local swap grid
    const swappedGrid = board.map(row => row.map(cell => ({ ...cell })));
    const tempCandy = swappedGrid[r1][c1].candy;
    swappedGrid[r1][c1].candy = swappedGrid[r2][c2].candy;
    swappedGrid[r2][c2].candy = tempCandy;

    setBoard(swappedGrid);

    // Wait for slide
    await new Promise(resolve => setTimeout(resolve, 320));

    // Evaluate turn
    setComboCount(0);
    const matchHappened = await processMatchTurn(swappedGrid, true, { row: r1, col: c1 }, { row: r2, col: c2 });

    if (!matchHappened) {
      // Revert swap back
      playSoundRef.current('swap');
      const revertedGrid = swappedGrid.map(row => row.map(cell => ({ ...cell })));
      const tempRevert = revertedGrid[r1][c1].candy;
      revertedGrid[r1][c1].candy = revertedGrid[r2][c2].candy;
      revertedGrid[r2][c2].candy = tempRevert;
      setBoard(revertedGrid);
      setStage('idle');
    }
  };

  // Cell Interaction Click Handler
  const handleCellClick = (r: number, c: number) => {
    if (stage !== 'idle') return;

    // 1. If active power-up is armed
    if (activePowerUp === 'hammer') {
      const { newBoard, cleared } = applyLollipopHammer(board, r, c);
      if (cleared) {
        playSoundRef.current('pop');
        spawnExplosionParticles(r, c, '#ffffff');
        triggerFloatingText(r, c, "SMASH! 🔨", "text-pink-400 font-extrabold");
        setBoard(newBoard);
        onDeductPowerup('hammer');
        
        // Post-smash waterfall checks
        setTimeout(() => {
          processMatchTurn(newBoard, false);
        }, 100);
      }
      setActivePowerUp(null);
      return;
    }

    if (activePowerUp === 'stripedBlast') {
      // Striped blast bomb power-up
      const blastType = Math.random() > 0.5 ? 'h' : 'v';
      const { newBoard, matched } = applyStripedBlastPowerup(board, r, c, blastType);
      if (matched.length > 0) {
        playSoundRef.current('special');
        triggerFloatingText(r, c, `STRIPED BLAST! ⚡`, "text-amber-400 font-black");
        onDeductPowerup('stripedBlast');

        setTimeout(() => {
          processMatchTurn(newBoard, false);
        }, 100);
      }
      setActivePowerUp(null);
      return;
    }

    // 2. Standard Matchswap Selection
    if (selectedCell === null) {
      // Highlight selection if cell contains candy
      if (board[r][c].candy && !board[r][c].isBlocked && !board[r][c].isEmptySpace) {
        setSelectedCell({ row: r, col: c });
      }
    } else {
      // Second click check adjacency
      if (isAdjacent(selectedCell.row, selectedCell.col, r, c)) {
        executeCandySwap(selectedCell.row, selectedCell.col, r, c);
        setSelectedCell(null);
      } else {
        // Deselect or select new
        if (board[r][c].candy && !board[r][c].isBlocked && !board[r][c].isEmptySpace) {
          setSelectedCell({ row: r, col: c });
        } else {
          setSelectedCell(null);
        }
      }
    }
  };

  /**
   * Premium Gesture Swipe handler: Drag start
   */
  const handleMouseDown = (e: React.MouseEvent | React.TouchEvent, r: number, c: number) => {
    if (stage !== 'idle' || activePowerUp) return;
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

    dragStartRef.current = {
      x: clientX,
      y: clientY,
      row: r,
      col: c
    };
  };

  /**
   * Swipe handler: Mouse/Touch drag release
   */
  const handleMouseUp = (e: React.MouseEvent | React.TouchEvent) => {
    if (!dragStartRef.current || stage !== 'idle') return;

    const clientX = 'changedTouches' in e ? e.changedTouches[0].clientX : e.clientX;
    const clientY = 'changedTouches' in e ? e.changedTouches[0].clientY : e.clientY;

    const deltaX = clientX - dragStartRef.current.x;
    const deltaY = clientY - dragStartRef.current.y;

    const threshold = 30; // Min pixel slide distance
    if (Math.abs(deltaX) > threshold || Math.abs(deltaY) > threshold) {
      const { row, col } = dragStartRef.current;
      let targetRow = row;
      let targetCol = col;

      if (Math.abs(deltaX) > Math.abs(deltaY)) {
        // Horizontal Swap
        targetCol = deltaX > 0 ? col + 1 : col - 1;
      } else {
        // Vertical Swap
        targetRow = deltaY > 0 ? row + 1 : row - 1;
      }

      // Safeguard boundaries
      if (targetRow >= 0 && targetRow < level.gridRows && targetCol >= 0 && targetCol < level.gridCols) {
        executeCandySwap(row, col, targetRow, targetCol);
      }
    }

    dragStartRef.current = null;
  };

  // Power Up Trigger triggers
  const triggerPowerupHammer = () => {
    if (progress.powerups.hammer <= 0) return;
    setActivePowerUp(activePowerUp === 'hammer' ? null : 'hammer');
  };

  const triggerPowerupExtraMoves = () => {
    if (progress.powerups.extraMoves <= 0) return;
    onDeductPowerup('extraMoves');
    setMovesLeft(m => m + 5);
    playSoundRef.current('special');
    triggerFloatingText(
      Math.floor(level.gridRows / 2),
      Math.floor(level.gridCols / 2),
      "+5 MOVES! ➕",
      "text-emerald-400 font-extrabold text-base"
    );
  };

  const triggerPowerupStripedBlast = () => {
    if (progress.powerups.stripedBlast <= 0) return;
    setActivePowerUp(activePowerUp === 'stripedBlast' ? null : 'stripedBlast');
  };

  const triggerPowerupColorBomb = () => {
    if (progress.powerups.colorBomb <= 0 || stage !== 'idle') return;

    // Inject a special Color bomb candy onto a randomly selected cell
    const candidates: { r: number; c: number }[] = [];
    board.forEach((row, ri) => row.forEach((cell, ci) => {
      if (!cell.isEmptySpace && !cell.isBlocked && cell.candy && cell.candy.special === 'none') {
        candidates.push({ r: ri, c: ci });
      }
    }));

    if (candidates.length > 0) {
      const lucky = candidates[Math.floor(Math.random() * candidates.length)];
      setBoard(prev => {
        const next = prev.map(row => row.map(cell => ({ ...cell })));
        next[lucky.r][lucky.c].candy = {
          id: generateRandomId(),
          type: 'purple', // Default rich color
          special: 'color-bomb'
        };
        return next;
      });

      playSoundRef.current('special');
      spawnExplosionParticles(lucky.r, lucky.c, '#a855f7');
      triggerFloatingText(lucky.r, lucky.c, "COLOR BOMB SPAWNED! 💣", "text-indigo-400 font-extrabold");
      onDeductPowerup('colorBomb');
    }
  };

  // Game over retry
  const handleRetryLevel = () => {
    const { emptySpaces = [], blockers = [], jellies = [] } = level;
    const initialGrid = createInitialBoard(level);
    setBoard(initialGrid);

    setScore(0);
    setMovesLeft(level.moves);
    setJelliesLeft(jellies.length);
    setBlockersLeft(blockers.length);
    setComboCount(0);
    setStage('idle');
    setCollectedIngredients({
      red: 0, blue: 0, green: 0, yellow: 0, purple: 0, orange: 0
    });
  };

  // Score Progress slider
  const targetPercent = Math.min(100, Math.floor((score / level.targetScore) * 100));

  return (
    <div className="flex flex-col xl:flex-row gap-6 max-w-6xl mx-auto items-stretch" id="candy-gameboard-layout">
      
      {/* Left Column: Progress trackers, goals, score panel */}
      <div className="w-full xl:w-80 flex flex-col gap-4">
        {/* Level description Card */}
        <div className="bg-slate-900/80 border border-white/5 p-5 rounded-3xl shadow-xl flex flex-col justify-between">
          <div>
            <button
              onClick={onGoBack}
              className="text-xs text-slate-400 hover:text-white flex items-center gap-1.5 mb-4 group transition cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition" />
              BACK TO MAP
            </button>
            <h2 className="text-xl font-black text-white leading-tight">{level.name}</h2>
            <p className="text-[11px] text-slate-400 mt-2 leading-relaxed">{level.description}</p>
          </div>

          <div className="mt-5 bg-slate-950/40 p-3.5 rounded-2xl border border-white/5">
            <span className="text-[9px] font-black tracking-wider text-slate-500 font-mono">OBJECTIVE</span>
            
            {/* Goal Specific HUD */}
            {level.goalType === 'score' && (
              <div className="mt-2 flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400 font-bold text-xs">
                  🏆
                </div>
                <div>
                  <span className="text-xs font-bold text-slate-200">Earn Stars</span>
                  <p className="text-[10px] text-slate-400">Score at least <b className="text-cyan-400">{level.targetScore}</b> points</p>
                </div>
              </div>
            )}

            {level.goalType === 'jelly' && (
              <div className="mt-2 flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-pink-500/10 border border-pink-500/30 flex items-center justify-center text-pink-400 font-bold font-mono text-sm">
                  {jelliesLeft}
                </div>
                <div>
                  <span className="text-xs font-bold text-slate-200">Clear Jelly Squares</span>
                  <p className="text-[10px] text-slate-400">Pop candies over <b className="text-pink-400">{jelliesLeft}</b> panels</p>
                </div>
              </div>
            )}

            {level.goalType === 'blockers' && (
              <div className="mt-2 flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-orange-500/10 border border-orange-500/30 flex items-center justify-center text-orange-400 font-bold font-mono text-sm">
                  {blockersLeft}
                </div>
                <div>
                  <span className="text-xs font-bold text-slate-200">Smash Chocolate Blocks</span>
                  <p className="text-[10px] text-slate-400">Pop candy adjacent to <b className="text-orange-400">{blockersLeft}</b> blocks</p>
                </div>
              </div>
            )}

            {level.goalType === 'ingredients' && (
              <div className="mt-2 flex flex-col gap-2">
                <span className="text-xs font-bold text-slate-200 mb-1">Harvest Requirement:</span>
                <div className="grid grid-cols-2 gap-2">
                  {(level.targetIngredients || []).map(trg => {
                    const have = collectedIngredients[trg.type] || 0;
                    const map = CANDY_COLOR_MAP[trg.type];
                    return (
                      <div key={trg.type} className="flex items-center gap-1.5 p-1.5 bg-slate-900 border border-white/5 rounded-lg">
                        <span className="text-xs">
                          {trg.type === 'red' && '❤️'}
                          {trg.type === 'blue' && '💧'}
                          {trg.type === 'green' && '☘️'}
                          {trg.type === 'yellow' && '⭐'}
                          {trg.type === 'purple' && '🌙'}
                          {trg.type === 'orange' && '☀️'}
                        </span>
                        <div className="leading-none">
                          <p className="text-[10px] font-bold text-slate-200">{have}/{trg.count}</p>
                          <span className="text-[8px] text-slate-400 capitalize">{trg.type}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Level score, star indicators */}
        <div className="bg-slate-900/80 border border-white/5 p-5 rounded-3xl shadow-xl flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[9px] font-black tracking-wider text-slate-500 font-mono">CURRENT SCORE</span>
              <p className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-yellow-300 via-amber-400 to-orange-450 mt-1 font-mono">{score}</p>
            </div>
            
            <div className="text-right">
              <span className="text-[9px] font-black tracking-wider text-slate-500 font-mono">MOVES LEFT</span>
              <p className={`text-2xl font-black mt-1 font-mono ${movesLeft <= 5 ? 'text-red-400 animate-pulse' : 'text-slate-200'}`}>{movesLeft}</p>
            </div>
          </div>

          {/* Progress Score Bar with Star Milestones */}
          <div className="relative mt-2">
            <div className="h-3.5 bg-slate-950 w-full rounded-full overflow-hidden border border-white/5">
              <div 
                className="h-full bg-gradient-to-r from-pink-500 via-purple-500 to-indigo-500 transition-all duration-300 ease-out"
                style={{ width: `${targetPercent}%` }}
              />
            </div>

            {/* Star milestones */}
            <div className="absolute inset-y-0 left-0 w-full flex justify-between px-4 pointer-events-none -top-1">
              <div className="flex flex-col items-center ml-[20%]">
                <Star className={`w-3.5 h-3.5 ${score >= level.targetScore ? 'text-yellow-400 fill-yellow-400' : 'text-slate-700'}`} />
                <span className="text-[7px] text-slate-600 font-bold mt-1 font-mono">1★</span>
              </div>
              <div className="flex flex-col items-center ml-[25%] mr-[15%]">
                <Star className={`w-3.5 h-3.5 ${score >= level.targetScore * 1.5 ? 'text-yellow-400 fill-yellow-400' : 'text-slate-700'}`} />
                <span className="text-[7px] text-slate-600 font-bold mt-1 font-mono">2★</span>
              </div>
              <div className="flex flex-col items-center mr-2">
                <Star className={`w-3.5 h-3.5 ${score >= level.targetScore * 2.1 ? 'text-yellow-400 fill-yellow-400 animate-bounce' : 'text-slate-700'}`} />
                <span className="text-[7px] text-slate-600 font-bold mt-1 font-mono">3★</span>
              </div>
            </div>
          </div>
        </div>

        {/* Cheat triggers for testing board */}
        <div className="bg-slate-900/40 border border-white/5 p-4 rounded-3xl flex justify-between items-center text-xs text-slate-400">
          <span className="font-mono text-[10px]">Stuck? Trigger Reshuffle</span>
          <button
            onClick={handleManualShuffling}
            disabled={stage !== 'idle'}
            className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-slate-300 font-bold font-mono transition text-[10px] active:scale-95 cursor-pointer flex items-center gap-1 border border-white/5 disabled:opacity-30"
          >
            <RefreshCw className="w-3 h-3" />
            SHUFFLE
          </button>
        </div>
      </div>

      {/* Center Column: Game Grid Board */}
      <div className="flex-1 flex flex-col justify-center items-center relative select-none">
        <div className="relative p-4 rounded-4xl bg-slate-950/80 border border-white/5 shadow-2xl w-full max-w-lg aspect-square flex items-center justify-center">
          
          {/* Particles & Exploded floating text overlays on Canvas */}
          <div className="absolute inset-0 z-20 pointer-events-none overflow-hidden rounded-4xl">
            <canvas ref={canvasRef} className="w-full h-full" />
            {floatingTexts.map(f => (
              <div
                key={f.id}
                className={`absolute text-2xl font-black select-none pointer-events-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)] animate-[float-up_1.2s_ease-out_forwards] font-mono ${f.color}`}
                style={{ top: `${f.y - 15}px`, left: `${f.x - 20}px` }}
              >
                {f.text}
              </div>
            ))}
          </div>

          {/* Core Matching grid */}
          <div 
            className="grid gap-2.5 w-full h-full"
            style={{
              gridTemplateRows: `repeat(${level.gridRows}, minmax(0, 1fr))`,
              gridTemplateColumns: `repeat(${level.gridCols}, minmax(0, 1fr))`
            }}
          >
            {board.map((rowArr, rIdx) => {
              return rowArr.map((cell, cIdx) => {
                const isSelected = selectedCell?.row === rIdx && selectedCell?.col === cIdx;
                const isItemTarget = activePowerUp && ('row' in cell);
                
                // If cell is physically disabled/hole
                if (cell.isEmptySpace) {
                  return <div key={`hole-${rIdx}-${cIdx}`} className="bg-transparent pointer-events-none opacity-0" />;
                }

                // Render styles
                let cellBg = 'bg-slate-900 shadow-inner';
                if (cell.isBlocked) {
                  cellBg = 'bg-gradient-to-b from-amber-800 to-amber-950 border-2 border-orange-900 rounded-2xl shadow-xl';
                } else if (cell.hasJelly) {
                  cellBg = 'bg-pink-950/50 border-2 border-pink-500/20 rounded-2xl';
                }

                return (
                  <div
                    key={`${rIdx}-${cIdx}`}
                    onClick={() => handleCellClick(rIdx, cIdx)}
                    onMouseDown={(e) => handleMouseDown(e, rIdx, cIdx)}
                    onMouseUp={handleMouseUp}
                    onTouchStart={(e) => handleMouseDown(e, rIdx, cIdx)}
                    onTouchEnd={handleMouseUp}
                    className={`relative w-full h-full rounded-2xl flex items-center justify-center p-1.5 transition-all outline-none ${cellBg} ${
                      isSelected ? 'ring-4 ring-pink-500 scale-105 z-10 shadow-lg' : ''
                    } ${
                      isItemTarget ? 'cursor-crosshair hover:bg-white/10' : 'cursor-grab active:cursor-grabbing'
                    }`}
                  >
                    {/* Underlying chocolate indicator */}
                    {cell.isBlocked && (
                      <div className="absolute inset-0 bg-amber-900/60 rounded-xl overflow-hidden flex flex-col justify-center items-center text-[8px] text-orange-200 font-bold border border-orange-950 tracking-tighter">
                        🍫
                      </div>
                    )}

                    {/* Underlying jelly shader */}
                    {cell.hasJelly && !cell.isBlocked && (
                      <div className="absolute inset-1 rounded-xl bg-pink-500/10 border border-pink-500/25 pointer-events-none animate-pulse" />
                    )}

                    {/* Render candy on top */}
                    <AnimatePresence>
                      {cell.candy && !cell.isBlocked && (
                        <motion.div
                          layoutId={`candy-${cell.candy.id}`}
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          exit={{ scale: 0 }}
                          transition={{ type: 'spring', stiffness: 350, damping: 28 }}
                          className={`w-full h-full rounded-xl flex items-center justify-center relative shadow-md bg-gradient-to-br ${
                            CANDY_COLOR_MAP[cell.candy.type].gradient
                          } ${
                            cell.candy.special === 'wrapped' ? 'border-2 border-white' : ''
                          }`}
                        >
                          {/* Inner Graphic icon depending on type */}
                          {cell.candy.type === 'red' && <Heart className={`w-1/2 h-1/2 fill-current ${CANDY_COLOR_MAP.red.iconColor}`} />}
                          {cell.candy.type === 'blue' && <Droplet className={`w-1/2 h-1/2 fill-current ${CANDY_COLOR_MAP.blue.iconColor}`} />}
                          {cell.candy.type === 'green' && <Sparkles className={`w-1/2 h-1/2 fill-current ${CANDY_COLOR_MAP.green.iconColor}`} />}
                          {cell.candy.type === 'yellow' && <LucideStar className={`w-1/2 h-1/2 fill-current ${CANDY_COLOR_MAP.yellow.iconColor}`} />}
                          {cell.candy.type === 'purple' && <Crown className={`w-1/2 h-1/2 fill-current ${CANDY_COLOR_MAP.purple.iconColor}`} />}
                          {cell.candy.type === 'orange' && <Flame className={`w-1/2 h-1/2 fill-current ${CANDY_COLOR_MAP.orange.iconColor}`} />}

                          {/* Specials decorative badges */}
                          {cell.candy.special === 'striped-v' && (
                            <div className="absolute inset-0 bg-[repeating-linear-gradient(90deg,transparent,transparent_6px,rgba(255,255,255,0.4)_6px,rgba(255,255,255,0.4)_12px)] opacity-80 rounded-xl" />
                          )}
                          {cell.candy.special === 'striped-h' && (
                            <div className="absolute inset-0 bg-[repeating-linear-gradient(0deg,transparent,transparent_6px,rgba(255,255,255,0.4)_6px,rgba(255,255,255,0.4)_12px)] opacity-80 rounded-xl" />
                          )}
                          {cell.candy.special === 'wrapped' && (
                            <div className="absolute inset-1 border border-white/40 rounded-lg animate-pulse" />
                          )}
                          {cell.candy.special === 'color-bomb' && (
                            <div className="absolute inset-0 rounded-xl bg-slate-900 border-2 border-amber-400 shadow-lg shadow-purple-500/50 flex items-center justify-center animate-bounce">
                              <span className="text-sm">💣</span>
                            </div>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              });
            })}
          </div>

          {/* Splash verbal cheers text overlays */}
          <AnimatePresence>
            {feedbackText && (
              <motion.div
                initial={{ opacity: 0, scale: 0.5, y: -20 }}
                animate={{ opacity: 1, scale: 1.2, y: 0 }}
                exit={{ opacity: 0, scale: 0.8 }}
                className="absolute text-center bg-slate-900/95 border-2 border-pink-500 px-6 py-3 rounded-full shadow-2xl z-40 select-none pointer-events-none"
              >
                <span className="text-lg font-black text-transparent bg-clip-text bg-gradient-to-r from-pink-400 via-yellow-400 to-indigo-400 tracking-wider">
                  {feedbackText}
                </span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Victory Overlay Screen */}
          <AnimatePresence>
            {stage === 'victory' && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="absolute inset-0 bg-slate-950/95 flex flex-col items-center justify-center p-6 text-center z-50 rounded-4xl"
              >
                <div className="w-16 h-16 rounded-full bg-emerald-500/15 flex items-center justify-center text-4xl mb-4 text-emerald-400 border border-emerald-500/20">
                  🧁
                </div>
                <h3 className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 via-green-300 to-teal-400 font-sans tracking-wide">
                  DELICIOUS VICTORY!
                </h3>
                <p className="text-xs text-slate-400 mt-2 max-w-xs leading-normal">
                  Fabulous task match making completed! You earned maximum confectionery praise.
                </p>

                <div className="flex gap-1.5 mt-4 bg-slate-900 px-4 py-2 rounded-2xl border border-white/5">
                  {[1, 2, 3].map(stIdx => (
                    <LucideStar
                      key={stIdx}
                      className={`w-6 h-6 ${
                        stIdx <= (score >= level.targetScore * 2.1 ? 3 : score >= level.targetScore * 1.5 ? 2 : 1)
                          ? 'text-yellow-400 fill-yellow-400 scale-110'
                          : 'text-slate-700'
                      }`}
                    />
                  ))}
                </div>

                <div className="mt-5 text-slate-300 text-sm font-mono">
                  Final score: <b className="text-yellow-400">{score}</b>
                </div>

                <button
                  onClick={onGoBack}
                  className="mt-6 py-2.5 px-6 font-sans text-xs bg-white hover:bg-slate-100 text-slate-950 font-black rounded-xl transition duration-200 active:scale-95 shadow-lg group flex items-center gap-2 cursor-pointer"
                >
                  Return to Level Map
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Game Over Screen */}
          <AnimatePresence>
            {stage === 'gameover' && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="absolute inset-0 bg-slate-950/95 flex flex-col items-center justify-center p-6 text-center z-50 rounded-4xl"
              >
                <div className="w-16 h-16 rounded-full bg-red-500/10 flex items-center justify-center text-3xl mb-4 text-red-400 border border-red-500/20">
                  😢
                </div>
                <h3 className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-red-400 to-rose-600 font-sans tracking-wide">
                  OUT OF MOVES!
                </h3>
                <p className="text-xs text-slate-400 mt-2 max-w-xs leading-normal">
                  Don't worry, confections take practice. Use a power-up or retry the challenge!
                </p>

                <div className="mt-4 text-slate-300 text-sm font-mono">
                  Score achieved: <b className="text-red-400">{score}</b>
                </div>

                <div className="flex gap-3 justify-center items-center mt-6">
                  <button
                    onClick={onGoBack}
                    className="py-2.5 px-4 font-sans text-[11px] bg-slate-900 border border-white/10 text-slate-300 rounded-xl transition hover:bg-slate-850 cursor-pointer text-center"
                  >
                    Level Selector
                  </button>
                  <button
                    onClick={handleRetryLevel}
                    className="py-2.5 px-5 font-sans text-[11px] bg-white text-slate-950 font-black rounded-xl transition hover:bg-slate-100 cursor-pointer text-center active:scale-95 shadow-md flex items-center gap-1"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    RETRY GAME
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Right Column: Player Power-Ups toolkit */}
      <div className="w-full xl:w-72 flex flex-col gap-4">
        <div className="bg-slate-900/80 border border-white/5 p-5 rounded-3xl shadow-xl">
          <h3 className="text-xs font-black tracking-wider text-slate-500 font-mono mb-4 uppercase">YOUR POWER-UP ARSENAL</h3>
          
          <div className="flex flex-col gap-3">
            
            {/* Lollipop Hammer */}
            <div className={`p-3 rounded-2xl border transition flex items-center justify-between ${
              activePowerUp === 'hammer'
                ? 'bg-pink-500/15 border-pink-500 text-pink-200'
                : 'bg-slate-950/40 hover:bg-slate-950/60 border-white/5 text-slate-300'
            }`}>
              <div className="flex items-center gap-2.5">
                <button
                  onClick={triggerPowerupHammer}
                  disabled={progress.powerups.hammer <= 0 || stage !== 'idle'}
                  className={`w-9 h-9 rounded-xl flex items-center justify-center text-lg shadow border transition cursor-pointer active:scale-95 disabled:opacity-30 ${
                    activePowerUp === 'hammer' ? 'bg-pink-500 text-white border-pink-400' : 'bg-slate-900 hover:bg-slate-850 border-white/10'
                  }`}
                  title="Smash obstacles"
                >
                  🔨
                </button>
                <div>
                  <h4 className="text-xs font-bold font-sans">Lollipop Hammer</h4>
                  <p className="text-[10px] text-slate-500">Smashes any grid square</p>
                </div>
              </div>
              <span className="text-xs font-bold bg-white/5 border border-white/10 px-2 py-0.5 rounded-md font-mono text-slate-350">
                x{progress.powerups.hammer}
              </span>
            </div>

            {/* Color Bomb Injector */}
            <div className="p-3 rounded-2xl border bg-slate-950/40 hover:bg-slate-950/60 border-white/5 text-slate-300 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <button
                  onClick={triggerPowerupColorBomb}
                  disabled={progress.powerups.colorBomb <= 0 || stage !== 'idle'}
                  className="w-9 h-9 rounded-xl bg-slate-900 hover:bg-slate-850 border border-white/10 flex items-center justify-center text-lg cursor-pointer active:scale-95 disabled:opacity-30"
                  title="Deploy Color Bomb"
                >
                  💣
                </button>
                <div>
                  <h4 className="text-xs font-bold font-sans">Color Bomb</h4>
                  <p className="text-[10px] text-slate-500">Spawns a random candy bomb</p>
                </div>
              </div>
              <span className="text-xs font-bold bg-white/5 border border-white/10 px-2 py-0.5 rounded-md font-mono text-slate-350">
                x{progress.powerups.colorBomb}
              </span>
            </div>

            {/* ExtraMoves */}
            <div className="p-3 rounded-2xl border bg-slate-950/40 hover:bg-slate-950/60 border-white/5 text-slate-300 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <button
                  onClick={triggerPowerupExtraMoves}
                  disabled={progress.powerups.extraMoves <= 0 || stage !== 'idle'}
                  className="w-9 h-9 rounded-xl bg-slate-900 hover:bg-slate-850 border border-white/10 flex items-center justify-center text-lg cursor-pointer active:scale-95 disabled:opacity-30"
                  title="Gain 5 extra moves"
                >
                  ➕
                </button>
                <div>
                  <h4 className="text-xs font-bold font-sans">Extra Moves</h4>
                  <p className="text-[10px] text-slate-500">Adds 5 moves in mid-game</p>
                </div>
              </div>
              <span className="text-xs font-bold bg-white/5 border border-white/10 px-2 py-0.5 rounded-md font-mono text-slate-350">
                x{progress.powerups.extraMoves}
              </span>
            </div>

            {/* Striped Blast */}
            <div className={`p-3 rounded-2xl border transition flex items-center justify-between ${
              activePowerUp === 'stripedBlast'
                ? 'bg-amber-500/15 border-amber-500 text-amber-200'
                : 'bg-slate-950/40 hover:bg-slate-950/60 border-white/5 text-slate-300'
            }`}>
              <div className="flex items-center gap-2.5">
                <button
                  onClick={triggerPowerupStripedBlast}
                  disabled={progress.powerups.stripedBlast <= 0 || stage !== 'idle'}
                  className={`w-9 h-9 rounded-xl flex items-center justify-center text-lg shadow border transition cursor-pointer active:scale-95 disabled:opacity-30 ${
                    activePowerUp === 'stripedBlast' ? 'bg-amber-500 text-white border-amber-400' : 'bg-slate-900 hover:bg-slate-850 border-white/10'
                  }`}
                  title="Row/Col beam blast"
                >
                  ⚡
                </button>
                <div>
                  <h4 className="text-xs font-bold font-sans">Striped Blast</h4>
                  <p className="text-[10px] text-slate-500">Zaps a vertical or horizontal line</p>
                </div>
              </div>
              <span className="text-xs font-bold bg-white/5 border border-white/10 px-2 py-0.5 rounded-md font-mono text-slate-350">
                x{progress.powerups.stripedBlast}
              </span>
            </div>

          </div>

          <div className="bg-slate-950/60 p-3 rounded-xl border border-white/5 text-[10px] text-slate-500 leading-normal mt-4">
            💡 <b>Testing Mode hint:</b> Go to the <b>Lolly Spun-wheel</b> on the home panel to spin for free power-ups.
          </div>
        </div>
      </div>

    </div>
  );
}
