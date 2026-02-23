// Basic Game Manager for Synthwave Smash VR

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
        this.shootSound = document.getElementById('shoot-sound');

        // Bind methods
        this.startGame = this.startGame.bind(this);
        this.endGame = this.endGame.bind(this);
        this.spawnTarget = this.spawnTarget.bind(this);
        this.onTargetHit = this.onTargetHit.bind(this);

        // Event Listeners
        this.startBtn.addEventListener('click', () => {
            // Request VR session if on headset
            const sceneEl = document.querySelector('a-scene');
            if (AFRAME.utils.device.checkHeadsetConnected()) {
                sceneEl.enterVR();
            }
            this.startGame();
        });

        // Listen for custom hit events
        this.el.sceneEl.addEventListener('target-hit', this.onTargetHit);
    },

    startGame: function () {
        this.score = 0;
        this.timeLeft = 60;
        this.isPlaying = true;
        this.updateUI();

        this.uiOverlay.classList.add('hidden');
        this.scoreDisplay.style.display = 'block';
        this.timeDisplay.style.display = 'block';

        // Clear existing targets
        const existingTargets = document.querySelectorAll('.target');
        existingTargets.forEach(target => target.parentNode.removeChild(target));

        // Start timers
        this.timerInterval = setInterval(() => {
            this.timeLeft--;
            this.updateUI();
            if (this.timeLeft <= 0) {
                this.endGame();
            }
        }, 1000);

        // Spawn targets periodically
        this.spawnInterval = setInterval(this.spawnTarget, 1000); // Faster spawning for driving feel
        
        // Spawn first target immediately
        this.spawnTarget();
    },

    endGame: function () {
        this.isPlaying = false;
        clearInterval(this.timerInterval);
        clearInterval(this.spawnInterval);

        // Update UI
        this.uiOverlay.classList.remove('hidden');
        this.uiOverlay.innerHTML = `
            <h1>Run Over!</h1>
            <p>Final Score: ${this.score}</p>
            <button id="restart-btn" onclick="document.querySelector('[game-manager]').components['game-manager'].startGame()">Ride Again</button>
        `;
        
        this.scoreDisplay.style.display = 'none';
        this.timeDisplay.style.display = 'none';
        this.vrTime.setAttribute('text', 'value', 'Game Over');
    },

    spawnTarget: function () {
        if (!this.isPlaying) return;

        const sceneEl = this.el.sceneEl;
        const target = document.createElement('a-entity');
        
        // Spawn far away and move towards player
        // X: -5 to 5 (lanes)
        // Y: 0.5 to 3 (height)
        // Z: -40 (far distance)
        const x = (Math.random() - 0.5) * 10;
        const y = Math.random() * 2.5 + 0.5;
        const z = -40;
        
        target.setAttribute('position', {x: x, y: y, z: z});
        
        // Visuals (Synthwave shapes: Pyramids, Cubes, Octahedrons)
        const shapes = ['tetrahedron', 'box', 'octahedron'];
        const randomShape = shapes[Math.floor(Math.random() * shapes.length)];
        
        const colors = ['#ff00ff', '#00ffff', '#ffff00'];
        const randomColor = colors[Math.floor(Math.random() * colors.length)];
        
        target.setAttribute('geometry', `primitive: ${randomShape}; radius: 0.5`);
        // Wireframe synthwave look
        target.setAttribute('material', `color: #000; emissive: ${randomColor}; emissiveIntensity: 1; wireframe: true`);
        target.setAttribute('class', 'target smashable');
        
        // Add animation (moving towards player to simulate driving)
        target.setAttribute('animation__move', `property: position; to: ${x} ${y} 10; dur: 4000; easing: linear`);
        target.setAttribute('animation__rotate', `property: rotation; to: ${Math.random()*360} ${Math.random()*360} ${Math.random()*360}; dur: 2000; loop: true; easing: linear`);
        
        // Add component to handle interaction
        target.setAttribute('smashable-target', '');

        // Auto-remove after it passes player
        setTimeout(() => {
            if (target.parentNode) {
                target.parentNode.removeChild(target);
            }
        }, 4000);

        sceneEl.appendChild(target);
    },

    onTargetHit: function (evt) {
        if (!this.isPlaying) return;
        
        this.score += 10;
        this.updateUI();
        
        // Play sound (if initialized)
        if (this.shootSound && this.shootSound.components && this.shootSound.components.sound) {
             this.shootSound.components.sound.playSound();
        }
    },

    updateUI: function () {
        this.scoreDisplay.innerText = `Score: ${this.score}`;
        this.timeDisplay.innerText = `Time: ${this.timeLeft}`;
        
        if (this.vrScore) this.vrScore.setAttribute('text', 'value', `Score: ${this.score}`);
        if (this.vrTime) this.vrTime.setAttribute('text', 'value', `Time: ${this.timeLeft}`);
    }
});

// Component attached to each target
AFRAME.registerComponent('smashable-target', {
    init: function () {
        this.el.addEventListener('click', this.smash.bind(this)); // For mouse/raycaster
        this.el.addEventListener('laser-hit', this.smash.bind(this)); // For blasters
    },

    smash: function () {
        // Prevent double smashing
        if (this.el.classList.contains('smashed')) return;
        this.el.classList.add('smashed');

        // Emit global event
        this.el.sceneEl.emit('target-hit', {target: this.el});

        // Particle effect (simple explosion: scale up, fade out)
        this.el.setAttribute('animation__smashScale', 'property: scale; to: 2 2 2; dur: 200; easing: easeOutQuad');
        this.el.setAttribute('animation__smashColor', 'property: material.color; to: #ffffff; dur: 100');
        
        setTimeout(() => {
            if (this.el.parentNode) {
                this.el.parentNode.removeChild(this.el);
            }
        }, 200);
    }
});

// Synthwave World Animation (Moving grid effect)
AFRAME.registerComponent('synthwave-world', {
    init: function () {
        this.grid = document.getElementById('moving-grid');
        this.offset = 0;
        this.speed = 10; // units per second
    },
    tick: function (time, timeDelta) {
        if (!this.grid) return;
        
        // Move grid texture to simulate forward motion
        // We simulate this by moving the grid entity slightly and resetting it
        this.offset += (this.speed * timeDelta) / 1000;
        if (this.offset > 1) { // 1 unit is the size of a grid square
            this.offset -= 1;
        }
        
        this.grid.setAttribute('position', `0 0.01 ${this.offset}`);
    }
});

// Laser Blaster Component for Controllers
AFRAME.registerComponent('laser-blaster', {
    schema: {
        hand: {type: 'string', default: 'right'}
    },
    init: function () {
        this.el.addEventListener('triggerdown', this.shoot.bind(this));
        
        // Fallback for mouse click if testing on desktop
        if (this.data.hand === 'right') {
            document.addEventListener('mousedown', this.shoot.bind(this));
        }
    },
    shoot: function () {
        const gameManager = document.querySelector('[game-manager]').components['game-manager'];
        if (!gameManager || !gameManager.isPlaying) return;

        const sceneEl = this.el.sceneEl;
        const laser = document.createElement('a-entity');
        
        // Get blaster position and rotation
        const position = new THREE.Vector3();
        const rotation = new THREE.Euler();
        
        // If in VR, use controller, else use camera
        if (this.el.sceneEl.is('vr-mode')) {
            this.el.object3D.getWorldPosition(position);
            this.el.object3D.getWorldRotation(rotation);
        } else {
            const camera = document.querySelector('a-camera');
            camera.object3D.getWorldPosition(position);
            camera.object3D.getWorldRotation(rotation);
            // Adjust to simulate right hand offset slightly
            position.y -= 0.3;
            position.x += 0.3;
        }

        laser.setAttribute('position', position);
        laser.setAttribute('rotation', {
            x: THREE.MathUtils.radToDeg(rotation.x),
            y: THREE.MathUtils.radToDeg(rotation.y),
            z: THREE.MathUtils.radToDeg(rotation.z)
        });
        
        // Laser appearance
        laser.setAttribute('geometry', 'primitive: cylinder; radius: 0.02; height: 1');
        laser.setAttribute('material', 'color: #ff00ff; emissive: #ff00ff; emissiveIntensity: 2');
        
        // Rotate laser to point forward along Z
        laser.setAttribute('geometry', 'primitive: cylinder; radius: 0.02; height: 1');
        // A-Frame cylinders are aligned with Y axis by default, we want Z
        const wrapper = document.createElement('a-entity');
        wrapper.setAttribute('position', position);
        wrapper.setAttribute('rotation', {
            x: THREE.MathUtils.radToDeg(rotation.x),
            y: THREE.MathUtils.radToDeg(rotation.y),
            z: THREE.MathUtils.radToDeg(rotation.z)
        });
        
        const visual = document.createElement('a-entity');
        visual.setAttribute('geometry', 'primitive: cylinder; radius: 0.02; height: 2');
        visual.setAttribute('material', 'color: #00ffff; emissive: #00ffff; emissiveIntensity: 2');
        visual.setAttribute('rotation', '90 0 0');
        visual.setAttribute('position', '0 0 -1'); // Offset so it shoots from tip
        
        wrapper.appendChild(visual);
        
        // Animation (shooting forward)
        // Calculate forward vector
        const forward = new THREE.Vector3(0, 0, -1);
        forward.applyEuler(rotation);
        forward.multiplyScalar(50); // Shoot 50 units far
        
        const targetPos = {
            x: position.x + forward.x,
            y: position.y + forward.y,
            z: position.z + forward.z
        };

        wrapper.setAttribute('animation__shoot', `property: position; to: ${targetPos.x} ${targetPos.y} ${targetPos.z}; dur: 500; easing: linear`);

        sceneEl.appendChild(wrapper);

        // Simple raycast for instant hit detection (lasers are fast)
        const raycaster = new THREE.Raycaster(position, forward.normalize());
        const targets = document.querySelectorAll('.target');
        
        // Filter out smashed ones and get THREE.js meshes
        const targetMeshes = [];
        const meshToEl = new Map();
        
        targets.forEach(t => {
            if (!t.classList.contains('smashed') && t.object3D.children[0]) {
                targetMeshes.push(t.object3D.children[0]);
                meshToEl.set(t.object3D.children[0], t);
            }
        });

        const intersects = raycaster.intersectObjects(targetMeshes, true);
        
        if (intersects.length > 0) {
            // Hit the closest target
            const hitEl = meshToEl.get(intersects[0].object);
            if (hitEl && hitEl.components['smashable-target']) {
                hitEl.components['smashable-target'].smash();
            }
        }

        // Cleanup laser
        setTimeout(() => {
            if (wrapper.parentNode) {
                wrapper.parentNode.removeChild(wrapper);
            }
        }, 500);
    }
});
