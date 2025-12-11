// ===== Game Constants =====
const COLS = 10;
const ROWS = 20;
const BLOCK_SIZE = 30;
const COLORS = {
    I: '#00f2fe',
    O: '#ffd166',
    T: '#a855f7',
    S: '#43e97b',
    Z: '#f5576c',
    J: '#667eea',
    L: '#ff8c42'
};

// Tetromino shapes
const SHAPES = {
    I: [[1, 1, 1, 1]],
    O: [[1, 1], [1, 1]],
    T: [[0, 1, 0], [1, 1, 1]],
    S: [[0, 1, 1], [1, 1, 0]],
    Z: [[1, 1, 0], [0, 1, 1]],
    J: [[1, 0, 0], [1, 1, 1]],
    L: [[0, 0, 1], [1, 1, 1]]
};

// ===== Game State =====
class Game {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.nextCanvas = document.getElementById('nextCanvas');
        this.nextCtx = this.nextCanvas.getContext('2d');

        this.board = this.createBoard();
        this.score = 0;
        this.lines = 0;
        this.level = 1;
        this.gameOver = false;
        this.isPaused = false;
        this.isStarted = false;

        this.currentPiece = null;
        this.nextPiece = null;
        this.dropCounter = 0;
        this.dropInterval = 1000;
        this.lastTime = 0;

        this.highScore = parseInt(localStorage.getItem('tetrisHighScore')) || 0;

        this.setupControls();
        this.updateDisplay();
    }

    createBoard() {
        return Array.from({ length: ROWS }, () => Array(COLS).fill(0));
    }

    setupControls() {
        document.addEventListener('keydown', (e) => {
            if (!this.isStarted) {
                if (e.code === 'Enter') {
                    this.start();
                }
                return;
            }

            if (this.gameOver) return;

            switch (e.code) {
                case 'ArrowLeft':
                    e.preventDefault();
                    this.move(-1);
                    break;
                case 'ArrowRight':
                    e.preventDefault();
                    this.move(1);
                    break;
                case 'ArrowDown':
                    e.preventDefault();
                    this.drop();
                    break;
                case 'ArrowUp':
                    e.preventDefault();
                    this.rotate();
                    break;
                case 'Space':
                    e.preventDefault();
                    this.hardDrop();
                    break;
                case 'Enter':
                    e.preventDefault();
                    this.togglePause();
                    break;
            }
        });

        document.getElementById('startButton').addEventListener('click', () => {
            this.start();
        });

        document.getElementById('restartButton').addEventListener('click', () => {
            this.restart();
        });
    }

    start() {
        this.isStarted = true;
        this.currentPiece = this.createPiece();
        this.nextPiece = this.createPiece();
        this.hideOverlay();
        requestAnimationFrame((time) => this.update(time));
    }

    restart() {
        this.board = this.createBoard();
        this.score = 0;
        this.lines = 0;
        this.level = 1;
        this.gameOver = false;
        this.isPaused = false;
        this.dropCounter = 0;
        this.dropInterval = 1000;
        this.updateDisplay();
        this.start();
    }

    togglePause() {
        this.isPaused = !this.isPaused;
        if (this.isPaused) {
            this.showOverlay('游戏暂停', '按回车键继续');
        } else {
            this.hideOverlay();
        }
    }

    createPiece() {
        const types = Object.keys(SHAPES);
        const type = types[Math.floor(Math.random() * types.length)];
        return {
            type,
            shape: SHAPES[type],
            color: COLORS[type],
            x: Math.floor((COLS - SHAPES[type][0].length) / 2),
            y: 0
        };
    }

    merge() {
        this.currentPiece.shape.forEach((row, y) => {
            row.forEach((value, x) => {
                if (value) {
                    const boardY = y + this.currentPiece.y;
                    const boardX = x + this.currentPiece.x;
                    if (boardY >= 0) {
                        this.board[boardY][boardX] = this.currentPiece.color;
                    }
                }
            });
        });
    }

    collide(piece, offsetX = 0, offsetY = 0) {
        for (let y = 0; y < piece.shape.length; y++) {
            for (let x = 0; x < piece.shape[y].length; x++) {
                if (piece.shape[y][x]) {
                    const newX = piece.x + x + offsetX;
                    const newY = piece.y + y + offsetY;

                    if (newX < 0 || newX >= COLS || newY >= ROWS) {
                        return true;
                    }

                    if (newY >= 0 && this.board[newY][newX]) {
                        return true;
                    }
                }
            }
        }
        return false;
    }

    move(dir) {
        if (!this.collide(this.currentPiece, dir, 0)) {
            this.currentPiece.x += dir;
        }
    }

    drop() {
        if (!this.collide(this.currentPiece, 0, 1)) {
            this.currentPiece.y++;
            this.dropCounter = 0;
        } else {
            this.merge();
            this.clearLines();
            this.currentPiece = this.nextPiece;
            this.nextPiece = this.createPiece();

            if (this.collide(this.currentPiece, 0, 0)) {
                this.endGame();
            }
        }
    }

    hardDrop() {
        // Drop the piece to the lowest possible position
        while (!this.collide(this.currentPiece, 0, 1)) {
            this.currentPiece.y++;
        }
        this.drop(); // Merge the piece immediately
    }

    rotate() {
        const rotated = this.currentPiece.shape[0].map((_, i) =>
            this.currentPiece.shape.map(row => row[i]).reverse()
        );

        const previousShape = this.currentPiece.shape;
        this.currentPiece.shape = rotated;

        // Wall kick
        let offset = 0;
        while (this.collide(this.currentPiece, offset, 0)) {
            offset = offset > 0 ? -(offset + 1) : -offset + 1;
            if (Math.abs(offset) > this.currentPiece.shape[0].length) {
                this.currentPiece.shape = previousShape;
                return;
            }
        }
        this.currentPiece.x += offset;
    }

    clearLines() {
        let linesCleared = 0;

        outer: for (let y = ROWS - 1; y >= 0; y--) {
            for (let x = 0; x < COLS; x++) {
                if (!this.board[y][x]) {
                    continue outer;
                }
            }

            // Clear the line with animation
            const row = this.board.splice(y, 1)[0].fill(0);
            this.board.unshift(row);
            linesCleared++;
            y++;
        }

        if (linesCleared > 0) {
            this.lines += linesCleared;
            // Scoring system
            const points = [0, 100, 300, 500, 800];
            this.score += points[linesCleared] * this.level;

            // Level up every 10 lines
            this.level = Math.floor(this.lines / 10) + 1;
            this.dropInterval = Math.max(100, 1000 - (this.level - 1) * 100);

            // Update high score
            if (this.score > this.highScore) {
                this.highScore = this.score;
                localStorage.setItem('tetrisHighScore', this.highScore);
            }

            this.updateDisplay();
        }
    }

    endGame() {
        this.gameOver = true;
        this.showOverlay('游戏结束', `您的得分: ${this.score}`);
    }

    update(time = 0) {
        if (this.gameOver) return;
        if (this.isPaused) {
            requestAnimationFrame((time) => this.update(time));
            return;
        }

        const deltaTime = time - this.lastTime;
        this.lastTime = time;
        this.dropCounter += deltaTime;

        if (this.dropCounter > this.dropInterval) {
            this.drop();
        }

        this.draw();
        this.drawNext();
        requestAnimationFrame((time) => this.update(time));
    }

    draw() {
        // Clear canvas
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // Draw grid
        this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
        this.ctx.lineWidth = 1;
        for (let y = 0; y <= ROWS; y++) {
            this.ctx.beginPath();
            this.ctx.moveTo(0, y * BLOCK_SIZE);
            this.ctx.lineTo(COLS * BLOCK_SIZE, y * BLOCK_SIZE);
            this.ctx.stroke();
        }
        for (let x = 0; x <= COLS; x++) {
            this.ctx.beginPath();
            this.ctx.moveTo(x * BLOCK_SIZE, 0);
            this.ctx.lineTo(x * BLOCK_SIZE, ROWS * BLOCK_SIZE);
            this.ctx.stroke();
        }

        // Draw board
        this.board.forEach((row, y) => {
            row.forEach((value, x) => {
                if (value) {
                    this.drawBlock(this.ctx, x, y, value);
                }
            });
        });

        // Draw current piece
        if (this.currentPiece) {
            this.currentPiece.shape.forEach((row, y) => {
                row.forEach((value, x) => {
                    if (value) {
                        this.drawBlock(
                            this.ctx,
                            this.currentPiece.x + x,
                            this.currentPiece.y + y,
                            this.currentPiece.color
                        );
                    }
                });
            });

            // Draw ghost piece
            this.drawGhost();
        }
    }

    drawGhost() {
        let ghostY = this.currentPiece.y;
        while (!this.collide(this.currentPiece, 0, ghostY - this.currentPiece.y + 1)) {
            ghostY++;
        }

        this.currentPiece.shape.forEach((row, y) => {
            row.forEach((value, x) => {
                if (value) {
                    const drawX = (this.currentPiece.x + x) * BLOCK_SIZE;
                    const drawY = (ghostY + y) * BLOCK_SIZE;

                    this.ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
                    this.ctx.fillRect(drawX + 1, drawY + 1, BLOCK_SIZE - 2, BLOCK_SIZE - 2);
                    this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
                    this.ctx.lineWidth = 2;
                    this.ctx.strokeRect(drawX + 2, drawY + 2, BLOCK_SIZE - 4, BLOCK_SIZE - 4);
                }
            });
        });
    }

    drawBlock(ctx, x, y, color) {
        const drawX = x * BLOCK_SIZE;
        const drawY = y * BLOCK_SIZE;

        // Main block
        ctx.fillStyle = color;
        ctx.fillRect(drawX + 1, drawY + 1, BLOCK_SIZE - 2, BLOCK_SIZE - 2);

        // Gradient overlay for 3D effect
        const gradient = ctx.createLinearGradient(drawX, drawY, drawX + BLOCK_SIZE, drawY + BLOCK_SIZE);
        gradient.addColorStop(0, 'rgba(255, 255, 255, 0.3)');
        gradient.addColorStop(1, 'rgba(0, 0, 0, 0.3)');
        ctx.fillStyle = gradient;
        ctx.fillRect(drawX + 1, drawY + 1, BLOCK_SIZE - 2, BLOCK_SIZE - 2);

        // Border highlight
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
        ctx.lineWidth = 2;
        ctx.strokeRect(drawX + 2, drawY + 2, BLOCK_SIZE - 4, BLOCK_SIZE - 4);
    }

    drawNext() {
        this.nextCtx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        this.nextCtx.fillRect(0, 0, this.nextCanvas.width, this.nextCanvas.height);

        if (!this.nextPiece) return;

        const offsetX = (this.nextCanvas.width - this.nextPiece.shape[0].length * BLOCK_SIZE) / 2;
        const offsetY = (this.nextCanvas.height - this.nextPiece.shape.length * BLOCK_SIZE) / 2;

        this.nextPiece.shape.forEach((row, y) => {
            row.forEach((value, x) => {
                if (value) {
                    const drawX = offsetX + x * BLOCK_SIZE;
                    const drawY = offsetY + y * BLOCK_SIZE;

                    // Main block
                    this.nextCtx.fillStyle = this.nextPiece.color;
                    this.nextCtx.fillRect(drawX + 1, drawY + 1, BLOCK_SIZE - 2, BLOCK_SIZE - 2);

                    // Gradient overlay
                    const gradient = this.nextCtx.createLinearGradient(
                        drawX, drawY, drawX + BLOCK_SIZE, drawY + BLOCK_SIZE
                    );
                    gradient.addColorStop(0, 'rgba(255, 255, 255, 0.3)');
                    gradient.addColorStop(1, 'rgba(0, 0, 0, 0.3)');
                    this.nextCtx.fillStyle = gradient;
                    this.nextCtx.fillRect(drawX + 1, drawY + 1, BLOCK_SIZE - 2, BLOCK_SIZE - 2);

                    // Border
                    this.nextCtx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
                    this.nextCtx.lineWidth = 2;
                    this.nextCtx.strokeRect(drawX + 2, drawY + 2, BLOCK_SIZE - 4, BLOCK_SIZE - 4);
                }
            });
        });
    }

    updateDisplay() {
        document.getElementById('score').textContent = this.score;
        document.getElementById('level').textContent = this.level;
        document.getElementById('lines').textContent = this.lines;
        document.getElementById('highScore').textContent = this.highScore;
    }

    showOverlay(title, message) {
        const overlay = document.getElementById('gameOverlay');
        document.getElementById('overlayTitle').textContent = title;
        document.getElementById('overlayMessage').textContent = message;
        overlay.classList.remove('hidden');
    }

    hideOverlay() {
        document.getElementById('gameOverlay').classList.add('hidden');
    }
}

// ===== Initialize Game =====
window.addEventListener('DOMContentLoaded', () => {
    const game = new Game();
});
