
(() => {
    const game = document.querySelector('#game'),
        ball = document.querySelector('#ball'),
        hoop = document.querySelector('#hoop'),
        board = document.querySelector('#board'),
        net = document.querySelector('#net'),
        clock = document.querySelector('#clock'),
        points = document.querySelector('#points'),
        hint = document.querySelector('#game-hint'),
        toggle = document.querySelector('#game-toggle');

    const rack = document.querySelector('#rack');
    const media = matchMedia('(max-width:850px) and (pointer:coarse)');

    // GAME SETTINGS
    const GRAVITY = 1250;
    const SHOT_SPEED = 1500;
    const FLICK_SENSITIVITY = 0.82;
    const GAME_DURATION = 20000;
    const RESET_DELAY = 5000;

    // MOVING HOOP SETTINGS
    const HOOP_CYCLE = 4;
    const HOOP_TRAVEL = 0.18;
    const HOOP_MAX_TRAVEL = 140;

    const segs = [
        'abcdef', 'bc', 'abdeg', 'abcdg',
        'bcfg', 'acdfg', 'acdefg', 'abc',
        'abcdefg', 'abcdfg'
    ];

    const paths = [
        'M4 2H24L27 5L24 8H4L1 5Z',
        'M25 9L28 6V26L25 29L22 26V12Z',
        'M25 31L28 34V54L25 57L22 54V34Z',
        'M4 55H24L27 58L24 61H4L1 58Z',
        'M1 34L4 31L7 34V54L4 57L1 54Z',
        'M1 9L4 6L7 9V26L4 29L1 26Z',
        'M4 28H24L27 31L24 34H4L1 31Z'
    ];

    function digits(el, n) {
        const s = String(Math.min(99, n)).padStart(2, '0');

        if (el.dataset.value === s) return;

        el.dataset.value = s;
        el.setAttribute('aria-label', s);

        el.innerHTML = [...s].map(d =>
            `<svg viewBox="0 0 29 63" aria-hidden="true">
                ${paths.map((p, i) =>
                    `<path d="${p}" fill="currentColor"
                    opacity="${segs[+d].includes('abcdefg'[i]) ? 1 : .10}"/>`
                ).join('')}
            </svg>`
        ).join('');
    }

    // CREATE FIVE BASKETBALLS

    const balls = Array.from({ length: 5 }, (_, i) => {
        const el = i === 0 ? ball : ball.cloneNode(true);

        if (i) {
            el.removeAttribute('id');
            game.append(el);
        }

        el.classList.add('game-ball');

        return {
            el,
            i,
            mode: 'ready',
            pointer: null,
            samples: []
        };
    });

    let score = 0,
        streak = 0,
        deadline = 0,
        ending = 0,
        last = 0,
        enabled = true,
        hoopStart = 0,
        hoopOffset = 0,
        hoopVelocity = 0;

    const size = b => b.el.offsetWidth || 44;

    function paint(b) {
        b.el.style.transform =
            `translate(${b.x - size(b) / 2}px,
            ${b.y - size(b) / 2}px)
            rotate(${b.angle}deg)`;

        b.el.classList.toggle('hot', streak >= 3);
    }

    // RETURN BALL TO RACK

    function home(b) {
        const r = rack.getBoundingClientRect();
        const d = size(b);

        Object.assign(b, {
            x: r.left + 6 + d * (b.i + .5),
            y: r.top - d * .43,
            vx: 0,
            vy: 0,
            angle: 0,
            spin: 0,
            mode: 'ready',
            pointer: null,
            scored: false
        });

        paint(b);
    }

    // RESET GAME

    function reset() {
        hoopStart = 0;
        hoopOffset = 0;
        hoopVelocity = 0;

        hoop.style.transform = 'translateY(0px)';

        score = 0;
        streak = 0;
        deadline = 0;
        ending = 0;

        points.classList.remove('flash');
        board.classList.remove('hit');

        digits(clock, GAME_DURATION / 1000);
        digits(points, 0);

        hint.hidden = false;

        balls.forEach(home);
    }

    function animate(el, cls) {
        el.classList.remove(cls);
        void el.offsetWidth;
        el.classList.add(cls);
    }

    // SUCCESSFUL BASKET

    function basket(b) {
        if (b.scored || ending) return;

        b.scored = true;

        score++;
        streak++;

        digits(points, score);

        animate(board, 'hit');
        animate(net, 'swish');
    }

    // END GAME

    function finish(now) {
        ending = now + RESET_DELAY;
        deadline = 0;

        digits(clock, 0);

        balls.forEach(home);

        animate(points, 'flash');
    }

    // TOUCH AND FLICK CONTROLS

    for (const b of balls) {
        const el = b.el;

        el.addEventListener('pointerdown', e => {
            if (ending ||
                !['ready', 'flight'].includes(b.mode)) return;

            if (b.mode === 'flight' && !b.scored) {
                streak = 0;
            }

            e.preventDefault();

            b.pointer = e.pointerId;

            el.setPointerCapture(e.pointerId);

            b.mode = 'drag';

            b.samples = [{
                x: e.clientX,
                y: e.clientY,
                t: performance.now()
            }];
        });

        el.addEventListener('pointermove', e => {
            if (b.pointer !== e.pointerId ||
                b.mode !== 'drag') return;

            const now = performance.now();

            b.x = e.clientX;
            b.y = e.clientY;

            b.samples.push({
                x: b.x,
                y: b.y,
                t: now
            });

            b.samples = b.samples.filter(
                s => now - s.t <= 150
            );

            paint(b);
        });

        el.addEventListener('pointerup', e => {
            if (b.pointer !== e.pointerId ||
                b.mode !== 'drag') return;

            const now = performance.now();

            const a = b.samples.find(
                s => now - s.t <= 120
            ) || b.samples[0];

            const dt = Math.max(
                .016, (now - a.t) / 1000
            );

            b.vx = (e.clientX - a.x) / dt;
            b.vy = (e.clientY - a.y) / dt;

            b.pointer = null;

            const speed = Math.hypot(b.vx, b.vy);

            if (speed < 80) {
                home(b);
                return;
            }

            b.vx *= FLICK_SENSITIVITY;
            b.vy *= FLICK_SENSITIVITY;

            if (speed > SHOT_SPEED) {
                b.vx *= SHOT_SPEED / speed;
                b.vy *= SHOT_SPEED / speed;
            }

            b.spin = b.vx * .7 + 180;
            b.mode = 'flight';
            b.shotAt = now;
            b.scored = false;

            // START TIMER AND HOOP MOVEMENT

            if (!deadline) {
                deadline = now + GAME_DURATION;
                hoopStart = now;
                hint.hidden = true;
            }
        });

        el.addEventListener('pointercancel', () => {
            if (b.mode === 'drag') home(b);
        });
    }

    // RIM COLLISION PHYSICS

    function collide(b, cx, cy, cr) {
        const dx = b.x - cx;
        const dy = b.y - cy;
        const d = Math.hypot(dx, dy);
        const limit = size(b) / 2 + cr;

        if (d >= limit) return;

        const nx = d > .001 ? dx / d : 0;
        const ny = d > .001 ? dy / d : -1;

        b.x = cx + nx * (limit + .05);
        b.y = cy + ny * (limit + .05);

        const n =
            b.vx * nx +
            (b.vy - hoopVelocity) * ny;

        if (n < 0) {
            b.vx -= 1.38 * n * nx;
            b.vy -= 1.38 * n * ny;

            b.spin +=
                (-b.vx * ny + b.vy * nx) * .45;
        }
    }

    // SOLID REAR HOOP AND MOUNTING BRACKET

    function collideSegment(
        b, ax, ay, bx, by, thickness
    ) {
        const dx = bx - ax;
        const dy = by - ay;

        const t = Math.max(0, Math.min(1,
            ((b.x - ax) * dx + (b.y - ay) * dy) /
            (dx * dx + dy * dy || 1)
        ));

        collide(
            b,
            ax + t * dx,
            ay + t * dy,
            thickness
        );
    }

    // BALL PHYSICS

    function physics(b, dt, r, previousRimY) {
        const rad = size(b) / 2;
        const w = game.clientWidth;
        const h = game.clientHeight;

        const rimY = r.top + r.height * .12;
        const left = r.left + r.width * .04;
        const right = r.left + r.width * .60;

        const ox = b.x;
        const oy = b.y;

        // Gravity and air resistance

        b.vy += GRAVITY * dt;

        b.vx *= Math.exp(-.20 * dt);
        b.vy *= Math.exp(-.20 * dt);

        b.x += b.vx * dt;
        b.y += b.vy * dt;

        b.angle += b.spin * dt;

        // Left wall

        if (b.x < rad) {
            b.x = rad;
            if (b.vx < 0) b.vx *= -.45;
        }

        // Right wall

        if (b.x > w - rad) {
            b.x = w - rad;
            if (b.vx > 0) b.vx *= -.45;
        }

        // Ceiling

        if (b.y < rad) {
            b.y = rad;
            if (b.vy < 0) b.vy *= -.40;
        }

        // Floor

        if (b.y > h - rad) {
            b.y = h - rad;

            if (b.vy > 0) {
                b.vy *= -.42;
                b.vx *= .85;
                b.spin = b.vx / rad * 180 / Math.PI;
            }
        }

        const edge = Math.max(2, r.width * .022);

        // Moving rim edges

        collide(b, left, rimY, edge);
        collide(b, right, rimY, edge);

        // Rear mounting bracket

        collideSegment(
            b, right, rimY,
            r.left + r.width * .98,
            rimY, edge
        );

        collideSegment(
            b, right, rimY,
            r.left + r.width * .98,
            r.top + r.height * .60,
            edge
        );

        collideSegment(
            b,
            r.left + r.width * .98,
            rimY,
            r.left + r.width * .98,
            r.top + r.height * .60,
            edge
        );

        // Scoring follows moving hoop

        if (
            !b.scored &&
            b.vy > 0 &&
            b.vy > hoopVelocity &&
            oy < previousRimY &&
            b.y >= rimY
        ) {
            const cross =
                ox + (b.x - ox) *
                (previousRimY - oy) /
                ((b.y - oy) - (rimY - previousRimY));

            if (
                cross > left + rad + edge - .5 &&
                cross < right - rad - edge + .5
            ) {
                basket(b);
                b.vx *= .65;
            }
        }
    }

    // MAIN ANIMATION LOOP

    function frame(now) {
        const dt = Math.min(
            .05, (now - last) / 1000 || 0
        );

        last = now;

        if (enabled && media.matches) {

            // Countdown

            if (deadline) {
                digits(clock, Math.max(
                    0,
                    Math.ceil((deadline - now) / 1000)
                ));

                if (now >= deadline) finish(now);
            }

            if (ending && now >= ending) reset();

            const steps = Math.max(
                1, Math.ceil(dt * 240)
            );

            const base = hoop.getBoundingClientRect();
            const baseTop = base.top - hoopOffset;

            for (let i = 0; i < steps; i++) {
                const old = hoopOffset;

                // SMOOTH UP AND DOWN HOOP MOVEMENT

                if (deadline) {
                    const t = Math.max(0,
                        (
                            now - dt * 1000 +
                            (i + 1) * dt * 1000 / steps -
                            hoopStart
                        ) / 1000
                    );

                    const range = Math.min(
                        game.clientHeight * HOOP_TRAVEL,
                        HOOP_MAX_TRAVEL
                    );

                    const omega =
                        2 * Math.PI / HOOP_CYCLE;

                    hoopOffset =
                        range *
                        (1 - Math.cos(t * omega)) / 2;

                    hoopVelocity =
                        range * omega *
                        Math.sin(t * omega) / 2;

                } else {
                    hoopVelocity = 0;
                }

                const r = {
                    left: base.left,
                    width: base.width,
                    height: base.height,
                    top: baseTop + hoopOffset
                };

                for (const b of balls) {
                    if (b.mode === 'flight') {
                        physics(
                            b,
                            dt / steps,
                            r,
                            baseTop + old +
                            base.height * .12
                        );
                    }
                }
            }

            // Apply visual hoop movement

            hoop.style.transform =
                `translateY(${hoopOffset}px)`;

            // Return completed shots to rack

            for (const b of balls) {
                if (b.mode === 'flight') {
                    const r = hoop.getBoundingClientRect();

                    if (
                        (b.scored &&
                         b.y > r.bottom + size(b) * .3) ||

                        now - b.shotAt > 4500 ||

                        (b.y >= game.clientHeight -
                         size(b) / 2 - .1 &&
                         Math.abs(b.vy) < 65 &&
                         Math.abs(b.vx) < 45)
                    ) {
                        if (!b.scored) streak = 0;

                        home(b);
                    }
                }

                paint(b);
            }
        }

        requestAnimationFrame(frame);
    }

    // SHOW OR HIDE GAME

    toggle.addEventListener('click', () => {
        enabled = !enabled;

        game.hidden = !enabled;

        toggle.textContent = enabled
            ? 'Hide game'
            : 'Play basketball';

        if (enabled) {
            reset();
        } else {
            deadline = 0;
            ending = 0;

            balls.forEach(b => {
                b.mode = 'ready';
                b.pointer = null;
            });
        }
    });

    window.addEventListener('resize', () => {
        balls.forEach(b => {
            if (b.mode === 'ready') home(b);
        });
    });

    media.addEventListener('change', reset);

    reset();

    requestAnimationFrame(frame);
})();
