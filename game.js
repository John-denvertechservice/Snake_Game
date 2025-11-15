// Game configuration
const GRID_SIZE = 20;
const CELL_SIZE = 20;
const GAME_SPEED = 150; // milliseconds between moves
const OBSTACLE_SPAWN_THRESHOLD = 50; // Spawn obstacles every 50 points
const MAX_OBSTACLES = 8; // Maximum number of obstacles on screen

// Game state
let canvas, ctx;
let snake = [];
let food = {};
let obstacles = [];
let dx = 0;
let dy = 0;
let score = 0;
let highScore = 0;
let gameRunning = false;
let gameLoop = null;
let nextDirection = { x: 0, y: 0 };
let lastObstacleScore = 0; // Track score when last obstacles were spawned

// Audio context and settings
let audioContext = null;
let soundEnabled = true;

// Initialize game
function init() {
    canvas = document.getElementById('gameCanvas');
    ctx = canvas.getContext('2d');
    
    // Set canvas size
    const gridWidth = 20;
    const gridHeight = 20;
    canvas.width = gridWidth * CELL_SIZE;
    canvas.height = gridHeight * CELL_SIZE;
    
    // Initialize audio context
    try {
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {
        console.log('Web Audio API not supported');
        soundEnabled = false;
    }
    
    // Load high score from localStorage
    loadHighScore();
    
    // Set up event listeners
    document.getElementById('startButton').addEventListener('click', startGame);
    document.getElementById('restartButton').addEventListener('click', startGame);
    document.getElementById('soundToggle').addEventListener('click', toggleSound);
    document.addEventListener('keydown', handleKeyPress);
    
    // Initialize snake
    resetGame();
    draw();
}

// Reset game state
function resetGame() {
    snake = [
        { x: 10, y: 10 },
        { x: 9, y: 10 },
        { x: 8, y: 10 }
    ];
    obstacles = [];
    dx = 1;
    dy = 0;
    nextDirection = { x: 1, y: 0 };
    score = 0;
    lastObstacleScore = 0;
    updateScore();
    generateFood();
    gameRunning = false;
}

// Generate food at random position
function generateFood() {
    do {
        food = {
            x: Math.floor(Math.random() * (canvas.width / CELL_SIZE)),
            y: Math.floor(Math.random() * (canvas.height / CELL_SIZE))
        };
    } while (
        snake.some(segment => segment.x === food.x && segment.y === food.y) ||
        obstacles.some(obs => obs.x === food.x && obs.y === food.y)
    );
}

// Generate obstacles at random positions
function generateObstacles() {
    if (obstacles.length >= MAX_OBSTACLES) return;
    
    const numToSpawn = Math.min(2, MAX_OBSTACLES - obstacles.length);
    const gridWidth = canvas.width / CELL_SIZE;
    const gridHeight = canvas.height / CELL_SIZE;
    
    for (let i = 0; i < numToSpawn; i++) {
        let obstacle;
        let attempts = 0;
        do {
            obstacle = {
                x: Math.floor(Math.random() * gridWidth),
                y: Math.floor(Math.random() * gridHeight)
            };
            attempts++;
        } while (
            attempts < 50 && (
                snake.some(segment => segment.x === obstacle.x && segment.y === obstacle.y) ||
                obstacles.some(obs => obs.x === obstacle.x && obs.y === obstacle.y) ||
                (food.x === obstacle.x && food.y === obstacle.y)
            )
        );
        
        if (attempts < 50) {
            obstacles.push(obstacle);
        }
    }
}

// Handle keyboard input
function handleKeyPress(e) {
    if (!gameRunning && e.key !== 'Enter') return;
    
    const key = e.key;
    
    // Prevent default behavior for arrow keys
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(key)) {
        e.preventDefault();
    }
    
    // Update next direction (prevents instant reverse)
    switch(key) {
        case 'ArrowUp':
            if (dy !== 1) nextDirection = { x: 0, y: -1 };
            break;
        case 'ArrowDown':
            if (dy !== -1) nextDirection = { x: 0, y: 1 };
            break;
        case 'ArrowLeft':
            if (dx !== 1) nextDirection = { x: -1, y: 0 };
            break;
        case 'ArrowRight':
            if (dx !== -1) nextDirection = { x: 1, y: 0 };
            break;
    }
}

// Start the game
function startGame() {
    resetGame();
    gameRunning = true;
    document.getElementById('startScreen').classList.add('hidden');
    document.getElementById('gameOverScreen').classList.add('hidden');
    
    // Resume audio context if it was suspended (browser autoplay policy)
    if (audioContext && audioContext.state === 'suspended') {
        audioContext.resume();
    }
    
    if (gameLoop) clearInterval(gameLoop);
    gameLoop = setInterval(update, GAME_SPEED);
}

// Update game state
function update() {
    // Update direction
    dx = nextDirection.x;
    dy = nextDirection.y;
    
    // Calculate new head position
    const head = {
        x: snake[0].x + dx,
        y: snake[0].y + dy
    };
    
    // Check wall collision
    if (head.x < 0 || head.x >= canvas.width / CELL_SIZE ||
        head.y < 0 || head.y >= canvas.height / CELL_SIZE) {
        gameOver();
        return;
    }
    
    // Check self collision
    if (snake.some(segment => segment.x === head.x && segment.y === head.y)) {
        gameOver();
        return;
    }
    
    // Check obstacle collision
    if (obstacles.some(obs => obs.x === head.x && obs.y === head.y)) {
        gameOver();
        return;
    }
    
    // Add new head
    snake.unshift(head);
    
    // Check if food is eaten
    if (head.x === food.x && head.y === food.y) {
        score += 10;
        updateScore();
        playSound('eat');
        generateFood();
        
        // Spawn obstacles at score thresholds
        if (score - lastObstacleScore >= OBSTACLE_SPAWN_THRESHOLD) {
            generateObstacles();
            lastObstacleScore = score;
        }
    } else {
        // Remove tail if no food eaten
        snake.pop();
    }
    
    draw();
}

// Draw game elements
function draw() {
    // Clear canvas
    ctx.fillStyle = '#1a1a2e';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Draw grid (optional, for visual reference)
    ctx.strokeStyle = '#16213e';
    ctx.lineWidth = 0.5;
    for (let i = 0; i <= canvas.width / CELL_SIZE; i++) {
        ctx.beginPath();
        ctx.moveTo(i * CELL_SIZE, 0);
        ctx.lineTo(i * CELL_SIZE, canvas.height);
        ctx.stroke();
    }
    for (let i = 0; i <= canvas.height / CELL_SIZE; i++) {
        ctx.beginPath();
        ctx.moveTo(0, i * CELL_SIZE);
        ctx.lineTo(canvas.width, i * CELL_SIZE);
        ctx.stroke();
    }
    
    // Draw obstacles
    obstacles.forEach(obs => {
        ctx.fillStyle = '#8b4513';
        ctx.fillRect(
            obs.x * CELL_SIZE + 1,
            obs.y * CELL_SIZE + 1,
            CELL_SIZE - 2,
            CELL_SIZE - 2
        );
        // Add a border to make obstacles more visible
        ctx.strokeStyle = '#654321';
        ctx.lineWidth = 1;
        ctx.strokeRect(
            obs.x * CELL_SIZE + 1,
            obs.y * CELL_SIZE + 1,
            CELL_SIZE - 2,
            CELL_SIZE - 2
        );
    });
    
    // Draw food
    ctx.fillStyle = '#ff6b6b';
    ctx.fillRect(
        food.x * CELL_SIZE + 2,
        food.y * CELL_SIZE + 2,
        CELL_SIZE - 4,
        CELL_SIZE - 4
    );
    
    // Draw snake
    snake.forEach((segment, index) => {
        if (index === 0) {
            // Head with different color
            ctx.fillStyle = '#4ecdc4';
        } else {
            // Body
            ctx.fillStyle = '#45b7aa';
        }
        ctx.fillRect(
            segment.x * CELL_SIZE + 2,
            segment.y * CELL_SIZE + 2,
            CELL_SIZE - 4,
            CELL_SIZE - 4
        );
    });
}

// Update score display
function updateScore() {
    document.getElementById('score').textContent = score;
    
    // Check and update high score
    if (score > highScore) {
        highScore = score;
        saveHighScore();
        updateHighScoreDisplay();
    }
}

// High score functions
function loadHighScore() {
    const saved = localStorage.getItem('snakeHighScore');
    if (saved !== null) {
        highScore = parseInt(saved, 10);
        updateHighScoreDisplay();
    }
}

function saveHighScore() {
    localStorage.setItem('snakeHighScore', highScore.toString());
}

function updateHighScoreDisplay() {
    const highScoreElement = document.getElementById('highScore');
    if (highScoreElement) {
        highScoreElement.textContent = highScore;
    }
    const finalHighScoreElement = document.getElementById('finalHighScore');
    if (finalHighScoreElement) {
        finalHighScoreElement.textContent = highScore;
    }
}

// Sound functions
function playSound(type) {
    if (!soundEnabled || !audioContext) return;
    
    try {
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        if (type === 'eat') {
            // Higher pitch for eating food
            oscillator.frequency.value = 800;
            oscillator.type = 'sine';
            gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.1);
            oscillator.start(audioContext.currentTime);
            oscillator.stop(audioContext.currentTime + 0.1);
        } else if (type === 'gameOver') {
            // Lower pitch for game over
            oscillator.frequency.value = 200;
            oscillator.type = 'sawtooth';
            gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.3);
            oscillator.start(audioContext.currentTime);
            oscillator.stop(audioContext.currentTime + 0.3);
        }
    } catch (e) {
        // Silently fail if audio context is not available
    }
}

function toggleSound() {
    soundEnabled = !soundEnabled;
    const soundToggle = document.getElementById('soundToggle');
    if (soundEnabled) {
        soundToggle.textContent = '🔊 Sound On';
        soundToggle.classList.remove('sound-off');
    } else {
        soundToggle.textContent = '🔇 Sound Off';
        soundToggle.classList.add('sound-off');
    }
}

// Game over
function gameOver() {
    gameRunning = false;
    clearInterval(gameLoop);
    playSound('gameOver');
    document.getElementById('finalScore').textContent = score;
    updateHighScoreDisplay();
    document.getElementById('gameOverScreen').classList.remove('hidden');
}

// Initialize when page loads
window.addEventListener('load', init);

