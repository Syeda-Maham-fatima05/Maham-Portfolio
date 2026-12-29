/* Lightweight Celestial Constellation Particles
 * - Respects prefers-reduced-motion
 * - Scales particle count for mobile vs desktop
 * - Pauses when tab is hidden to save CPU/GPU
 */
(function () {
    const canvas = document.getElementById("aurora-constellation");
    if (!canvas) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reducedMotion.matches) {
        canvas.style.display = "none";
        return;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const lightPalette = [
        "rgba(157, 132, 199, 0.45)", // lavender
        "rgba(220, 134, 120, 0.42)", // coral blush
        "rgba(210, 178, 224, 0.48)", // soft lilac
        "rgba(75, 62, 102, 0.28)"    // subtle plum
    ];

    const darkPalette = [
        "rgba(188, 168, 232, 0.55)", // soft lavender #BCA8E8
        "rgba(233, 165, 160, 0.50)", // rose gold #E9A5A0
        "rgba(248, 241, 245, 0.35)", // soft ivory #F8F1F5
        "rgba(189, 177, 201, 0.38)"  // dusty lavender #BDB1C9
    ];

    function isDarkTheme() {
        return document.documentElement.getAttribute("data-theme") === "dark";
    }

    function activePalette() {
        return isDarkTheme() ? darkPalette : lightPalette;
    }

    let palette = activePalette();

    let width = 0;
    let height = 0;
    let dpr = 1;
    let particles = [];
    let rafId = null;
    let isRunning = false;

    const pointer = {
        x: null,
        y: null,
        radius: 130
    };

    function createParticles() {
        const isMobile = width < 768;
        const count = isMobile ? 20 : Math.min(44, Math.floor((width * height) / 28000));
        particles = [];

        for (let i = 0; i < count; i++) {
            const baseSpeed = isMobile ? 0.14 : 0.2;
            particles.push({
                x: Math.random() * width,
                y: Math.random() * height,
                vx: (Math.random() - 0.5) * baseSpeed * 2,
                vy: (Math.random() - 0.5) * baseSpeed * 2,
                r: 1.4 + Math.random() * 2.1,
                color: palette[i % palette.length],
                isStar: i % 5 === 0,
                phase: Math.random() * Math.PI * 2,
                twinkleSpeed: 0.008 + Math.random() * 0.012
            });
        }
    }

    function resize() {
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        width = window.innerWidth;
        height = window.innerHeight;
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
        canvas.style.width = width + "px";
        canvas.style.height = height + "px";
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        createParticles();
    }

    function drawFourPointStar(x, y, radius, color, alpha) {
        ctx.save();
        ctx.translate(x, y);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = color;
        ctx.beginPath();
        const inner = radius * 0.26;
        ctx.moveTo(0, -radius);
        ctx.quadraticCurveTo(inner, -inner, radius, 0);
        ctx.quadraticCurveTo(inner, inner, 0, radius);
        ctx.quadraticCurveTo(-inner, inner, -radius, 0);
        ctx.quadraticCurveTo(-inner, -inner, 0, -radius);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }

    function step() {
        ctx.clearRect(0, 0, width, height);

        const maxDist = width < 768 ? 105 : 138;
        const maxDistSq = maxDist * maxDist;

        for (let i = 0; i < particles.length; i++) {
            const p = particles[i];

            // Gentle drift
            p.x += p.vx;
            p.y += p.vy;
            p.phase += p.twinkleSpeed;

            // Gentle pointer response
            if (pointer.x !== null && pointer.y !== null) {
                const dx = pointer.x - p.x;
                const dy = pointer.y - p.y;
                const distSq = dx * dx + dy * dy;
                if (distSq > 1 && distSq < pointer.radius * pointer.radius) {
                    const dist = Math.sqrt(distSq);
                    const force = (1 - dist / pointer.radius) * 0.32;
                    p.x -= (dx / dist) * force;
                    p.y -= (dy / dist) * force;
                }
            }

            // Soft wrap around edges
            if (p.x < -12) p.x = width + 12;
            else if (p.x > width + 12) p.x = -12;
            if (p.y < -12) p.y = height + 12;
            else if (p.y > height + 12) p.y = -12;

            const twinkle = 0.55 + Math.sin(p.phase) * 0.38;

            // Draw gossamer constellation links
            for (let j = i + 1; j < particles.length; j++) {
                const q = particles[j];
                const dx = p.x - q.x;
                const dy = p.y - q.y;
                const distSq = dx * dx + dy * dy;
                if (distSq < maxDistSq) {
                    const opacity = (1 - Math.sqrt(distSq) / maxDist) * (isDarkTheme() ? 0.22 : 0.16);
                    ctx.beginPath();
                    ctx.strokeStyle = isDarkTheme()
                        ? `rgba(188, 168, 232, ${opacity.toFixed(3)})`
                        : `rgba(148, 122, 186, ${opacity.toFixed(3)})`;
                    ctx.lineWidth = 0.85;
                    ctx.moveTo(p.x, p.y);
                    ctx.lineTo(q.x, q.y);
                    ctx.stroke();
                }
            }

            // Draw particle or mini 4-point star
            if (p.isStar) {
                drawFourPointStar(p.x, p.y, p.r * 2.1, p.color, twinkle);
            } else {
                ctx.save();
                ctx.globalAlpha = twinkle;
                ctx.fillStyle = p.color;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }
        }

        rafId = window.requestAnimationFrame(step);
    }

    function start() {
        if (isRunning || reducedMotion.matches) return;
        isRunning = true;
        rafId = window.requestAnimationFrame(step);
    }

    function stop() {
        if (!isRunning) return;
        isRunning = false;
        if (rafId !== null) {
            window.cancelAnimationFrame(rafId);
            rafId = null;
        }
    }

    window.addEventListener("pointermove", (e) => {
        if (e.pointerType === "mouse") {
            pointer.x = e.clientX;
            pointer.y = e.clientY;
        }
    }, { passive: true });

    window.addEventListener("pointerleave", () => {
        pointer.x = null;
        pointer.y = null;
    });

    let resizeTimer;
    window.addEventListener("resize", () => {
        window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(resize, 160);
    }, { passive: true });

    document.addEventListener("visibilitychange", () => {
        if (document.hidden) stop();
        else start();
    });

    reducedMotion.addEventListener("change", (e) => {
        if (e.matches) {
            stop();
            ctx.clearRect(0, 0, width, height);
            canvas.style.display = "none";
        } else {
            canvas.style.display = "block";
            resize();
            start();
        }
    });

    window.addEventListener("portfolio-theme-change", () => {
        palette = activePalette();
        particles.forEach((p, i) => {
            p.color = palette[i % palette.length];
        });
    });

    resize();
    start();
})();
