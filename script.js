// Basic Game Manager for Chroma Smash VR

AFRAME.registerComponent('game-manager', {
    init: function () {
        this.score = 0;
        this.timeLeft = 60;
        this.isPlaying = false;
        this.timerInterval = null;
        this.spawnInterval = null;

        // UI Elements
        this.scoreDisplay = document.getElementById('score-display');
        this.timeDisplay = document.getElementById('time-display');
        this.vrScore = document.getElementById('vr-score');
        this.vrTime = document.getElementById('vr-time');
        this.startBtn = document.getElementById('start-btn');
        this.uiOverlay = document.getElementById('ui-overlay');
        
        // Audio
        this.smashSound = document.getElementById('smash-sound');

        // Bind methods
        this.startGame = this.startGame.bind(this);
        this.endGame = this.endGame.bind(this);
        this.spawnOrb = this.spawnOrb.bind(this);
        this.onOrbSmashed = this.onOrbSmashed.bind(this);

        // Event Listeners
        this.startBtn.addEventListener('click', () => {
            // Request VR session if on headset
            const sceneEl = document.querySelector('a-scene');
            if (AFRAME.utils.device.checkHeadsetConnected()) {
                sceneEl.enterVR();
            }
            this.startGame();
        });

        // Listen for custom smash events
        this.el.sceneEl.addEventListener('orb-smashed', this.onOrbSmashed);
    },

    startGame: function () {
        this.score = 0;
        this.timeLeft = 60;
        this.isPlaying = true;
        this.updateUI();

        this.uiOverlay.classList.add('hidden');
        this.scoreDisplay.style.display = 'block';
        this.timeDisplay.style.display = 'block';

        // Clear existing orbs
        const existingOrbs = document.querySelectorAll('.orb');
        existingOrbs.forEach(orb => orb.parentNode.removeChild(orb));

        // Start timers
        this.timerInterval = setInterval(() => {
            this.timeLeft--;
            this.updateUI();
            if (this.timeLeft <= 0) {
                this.endGame();
            }
        }, 1000);

        // Spawn orbs periodically
        this.spawnInterval = setInterval(this.spawnOrb, 1500);
        
        // Spawn first orb immediately
        this.spawnOrb();
    },

    endGame: function () {
        this.isPlaying = false;
        clearInterval(this.timerInterval);
        clearInterval(this.spawnInterval);

        // Update UI
        this.uiOverlay.classList.remove('hidden');
        this.uiOverlay.innerHTML = `
            <h1>Game Over!</h1>
            <p>Final Score: ${this.score}</p>
            <button id="restart-btn" onclick="document.querySelector('[game-manager]').components['game-manager'].startGame()">Play Again</button>
        `;
        
        this.scoreDisplay.style.display = 'none';
        this.timeDisplay.style.display = 'none';
        this.vrTime.setAttribute('text', 'value', 'Game Over');
    },

    spawnOrb: function () {
        if (!this.isPlaying) return;

        const sceneEl = this.el.sceneEl;
        const orb = document.createElement('a-entity');
        
        // Random position in front of player
        // X: -2 to 2 (left/right)
        // Y: 0.5 to 2.5 (height)
        // Z: -1.5 to -3 (depth)
        const x = (Math.random() - 0.5) * 4;
        const y = Math.random() * 2 + 0.5;
        const z = -Math.random() * 1.5 - 1.5;
        
        orb.setAttribute('position', {x: x, y: y, z: z});
        
        // Visuals
        const colors = ['#ff00ff', '#00ffff', '#ffff00', '#ff0000', '#00ff00'];
        const randomColor = colors[Math.floor(Math.random() * colors.length)];
        
        orb.setAttribute('geometry', 'primitive: sphere; radius: 0.2');
        orb.setAttribute('material', `color: ${randomColor}; emissive: ${randomColor}; emissiveIntensity: 0.5; roughness: 0.2`);
        orb.setAttribute('class', 'orb smashable');
        
        // Add animation (floating)
        orb.setAttribute('animation__float', `property: position; dir: alternate; dur: 2000; easing: easeInOutSine; loop: true; to: ${x} ${y+0.2} ${z}`);
        
        // Add component to handle interaction
        orb.setAttribute('smashable-orb', '');

        // Auto-remove after some time to keep performance up
        setTimeout(() => {
            if (orb.parentNode) {
                orb.parentNode.removeChild(orb);
            }
        }, 8000);

        sceneEl.appendChild(orb);
    },

    onOrbSmashed: function (evt) {
        if (!this.isPlaying) return;
        
        this.score += 10;
        this.updateUI();
        
        // Play sound (if initialized)
        if (this.smashSound && this.smashSound.components && this.smashSound.components.sound) {
             this.smashSound.components.sound.playSound();
        } else {
             // Fallback basic sound if a-sound isn't used correctly
             console.log("Smash!");
        }
    },

    updateUI: function () {
        this.scoreDisplay.innerText = `Score: ${this.score}`;
        this.timeDisplay.innerText = `Time: ${this.timeLeft}`;
        
        if (this.vrScore) this.vrScore.setAttribute('text', 'value', `Score: ${this.score}`);
        if (this.vrTime) this.vrTime.setAttribute('text', 'value', `Time: ${this.timeLeft}`);
    }
});

// Component attached to each orb
AFRAME.registerComponent('smashable-orb', {
    init: function () {
        this.el.addEventListener('hit', this.smash.bind(this));
        this.el.addEventListener('raycaster-intersected', this.smash.bind(this));
        this.el.addEventListener('mouseenter', this.smash.bind(this)); // For mouse fallback
        
        // Add simple physics body if physics system is present
        // Or just rely on simple collision detection below
    },

    smash: function () {
        // Prevent double smashing
        if (this.el.classList.contains('smashed')) return;
        this.el.classList.add('smashed');

        // Emit global event
        this.el.sceneEl.emit('orb-smashed', {orb: this.el});

        // Particle effect (simple scale down)
        this.el.setAttribute('animation__smash', 'property: scale; to: 0 0 0; dur: 150; easing: easeOutQuad');
        
        setTimeout(() => {
            if (this.el.parentNode) {
                this.el.parentNode.removeChild(this.el);
            }
        }, 150);
    }
});

// Component to add simple collision to hands/controllers
AFRAME.registerComponent('simple-collider', {
    schema: {
        objects: {type: 'selectorAll'}
    },
    tick: function () {
        const myPos = new THREE.Vector3();
        this.el.object3D.getWorldPosition(myPos);

        const targets = this.data.objects;
        for (let i = 0; i < targets.length; i++) {
            const target = targets[i];
            if (!target.classList.contains('smashed')) {
                const targetPos = new THREE.Vector3();
                target.object3D.getWorldPosition(targetPos);
                
                // Distance check (approximate sphere collision)
                const dist = myPos.distanceTo(targetPos);
                // 0.2 is orb radius, 0.1 is approximate hand radius
                if (dist < 0.3) {
                    target.components['smashable-orb'].smash();
                }
            }
        }
    }
});
