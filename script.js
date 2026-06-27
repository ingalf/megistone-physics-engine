/*
  Simulatore condensatori v3.3
  Coordinate centralizzate in GEOMETRY.
*/

const GEOMETRY = {
    series: {
        overlay: {
            C1: { x: 31, y: 8 },
            C2: { x: 90, y: 8 },
            V1: { x: 6, y: 6 },
            V2: { x: 65, y: 6 },
            Q1: { x: 19, y: 6 },
            Q2: { x: 78, y: 6 }
        },

        fields: [
            { x1: .305, x2: .425, y1: .38, y2: .62, source: "V1" },
            { x1: .585, x2: .705, y1: .38, y2: .62, source: "V2" }
        ],

        plates: [
            { capacitor: "C1", type: "plus",  x: .292, y: .50 },
            { capacitor: "C1", type: "minus", x: .438, y: .50 },
            { capacitor: "C2", type: "plus",  x: .572, y: .50 },
            { capacitor: "C2", type: "minus", x: .718, y: .50 }
        ],

        paths: [
            [
                { x: .12, y: .25 }, { x: .30, y: .25 }, { x: .30, y: .50 },
                { x: .48, y: .50 }, { x: .48, y: .25 }, { x: .88, y: .25 }
            ],
            [
                { x: .88, y: .75 }, { x: .70, y: .75 }, { x: .70, y: .50 },
                { x: .52, y: .50 }, { x: .52, y: .75 }, { x: .12, y: .75 }
            ],
            [
                { x: .12, y: .25 }, { x: .12, y: .75 }, { x: .88, y: .75 },
                { x: .88, y: .25 }, { x: .12, y: .25 }
            ]
        ]
    },

    parallel: {
        overlay: {
            C1: { x: 31, y: 8 },
            C2: { x: 90, y: 8 },
            V1: { x: 6, y: 6 },
            V2: { x: 65, y: 6 },
            Q1: { x: 19, y: 6 },
            Q2: { x: 78, y: 6 }
        },

        fields: [
            { x1: .305, x2: .475, y1: .29, y2: .47, source: "parallel" },
            { x1: .720, x2: .840, y1: .42, y2: .62, source: "parallel" }
        ],

        plates: [
    { capacitor: "C1", type: "plus",  x: .292, y: .38, direction: "vertical" },
    { capacitor: "C1", type: "minus", x: .488, y: .38, direction: "vertical" },

    { capacitor: "C2", type: "plus",  x: .720, y: .50, direction: "vertical" },
    { capacitor: "C2", type: "minus", x: .840, y: .50, direction: "vertical" }
],

        paths: [
            [
                { x: .12, y: .25 }, { x: .30, y: .25 }, { x: .30, y: .34 },
                { x: .50, y: .34 }, { x: .50, y: .25 }, { x: .88, y: .25 }
            ],
            [
                { x: .12, y: .75 }, { x: .30, y: .75 }, { x: .30, y: .66 },
                { x: .50, y: .66 }, { x: .50, y: .75 }, { x: .88, y: .75 }
            ],
            [
                { x: .12, y: .25 }, { x: .12, y: .75 }, { x: .88, y: .75 },
                { x: .88, y: .25 }, { x: .12, y: .25 }
            ]
        ]
    }
};

class DOM {
    static get(id) {
        const el = document.getElementById(id);
        if (!el) throw new Error(`Elemento mancante: #${id}`);
        return el;
    }
}

class PhysicsModel {
    constructor() {
        this.mode = "series";
    }

    toggleMode() {
        this.mode = this.mode === "series" ? "parallel" : "series";
    }

    calculate(C1, C2, V) {
        let Ceq, Q, V1, V2, Q1, Q2;

        if (this.mode === "series") {
            Ceq = (C1 * C2) / (C1 + C2);
            Q = Ceq * V;
            V1 = Q / C1;
            V2 = Q / C2;
            Q1 = Q;
            Q2 = Q;
        } else {
            Ceq = C1 + C2;
            Q = Ceq * V;
            V1 = V;
            V2 = V;
            Q1 = C1 * V;
            Q2 = C2 * V;
        }

        const E = 0.5 * Ceq * V * V;
        return { mode: this.mode, C1, C2, V, Ceq, Q, V1, V2, Q1, Q2, E };
    }
}

class PathEngine {
    static lerp(a, b, t) {
        return a + (b - a) * t;
    }

    static pointOnPolyline(points, progress) {
        const p = ((progress % 1) + 1) % 1;
        const segments = [];
        let total = 0;

        for (let i = 0; i < points.length - 1; i++) {
            const a = points[i];
            const b = points[i + 1];
            const len = Math.hypot(b.x - a.x, b.y - a.y);
            segments.push({ a, b, len });
            total += len;
        }

        let distance = p * total;

        for (const s of segments) {
            if (distance <= s.len) {
                const t = s.len === 0 ? 0 : distance / s.len;
                return {
                    x: this.lerp(s.a.x, s.b.x, t),
                    y: this.lerp(s.a.y, s.b.y, t),
                    angle: Math.atan2(s.b.y - s.a.y, s.b.x - s.a.x)
                };
            }

            distance -= s.len;
        }

        const last = segments[segments.length - 1];
        return { x: last.b.x, y: last.b.y, angle: 0 };
    }
}

class ParticleSystem {
    constructor(count = 52) {
        this.particles = [];
        this.impulse = 0;

        for (let i = 0; i < count; i++) {
            this.particles.push({
                progress: i / count,
                speed: 0.055 + Math.random() * 0.025,
                radius: 2.5 + Math.random() * 1.6,
                phase: Math.random() * Math.PI * 2,
                pathIndex: i % 3
            });
        }
    }

    boost() {
        this.impulse = 1;
    }

    update(dt, voltage) {
        const base = 0.13 + voltage / 24 * 0.18;
        const boost = this.impulse * 0.5;

        for (const p of this.particles) {
            p.progress = (p.progress + dt * (base + boost) * p.speed) % 1;
            p.phase += dt * 4;
        }

        this.impulse = Math.max(0, this.impulse - dt * 1.8);
    }
}

class CanvasEngine {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext("2d");
        this.width = 0;
        this.height = 0;
        this.dpr = Math.max(1, window.devicePixelRatio || 1);
        this.lastTime = performance.now();
        this.running = false;
        this.state = null;
        this.particles = new ParticleSystem();

        this.resize();
        window.addEventListener("resize", () => this.resize());
    }

    setState(state) {
        this.state = state;
    }

    animateCharge() {
        this.particles.boost();
    }

    resize() {
        const rect = this.canvas.getBoundingClientRect();

        this.width = rect.width;
        this.height = rect.height;
        this.dpr = Math.max(1, window.devicePixelRatio || 1);

        this.canvas.width = Math.round(this.width * this.dpr);
        this.canvas.height = Math.round(this.height * this.dpr);

        this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    start() {
        if (this.running) return;
        this.running = true;

        const loop = (time) => {
            const dt = Math.min(0.033, (time - this.lastTime) / 1000);
            this.lastTime = time;

            this.update(dt);
            this.render(time / 1000);

            requestAnimationFrame(loop);
        };

        requestAnimationFrame(loop);
    }

    update(dt) {
        if (!this.state) return;
        this.particles.update(dt, this.state.V);
    }

    clear() {
        this.ctx.clearRect(0, 0, this.width, this.height);
    }

    nx(x) {
        return x * this.width;
    }

    ny(y) {
        return y * this.height;
    }

    get geometry() {
        return GEOMETRY[this.state.mode];
    }

    render(t) {
        if (!this.state) return;

        this.clear();
        this.drawElectricFields(t);
        this.drawArmatureCharges(t);
        this.drawParticles(t);
        this.drawAnimatedArrows(t);
    }

    drawElectricFields(t) {
        const ctx = this.ctx;
        const fields = this.geometry.fields;

        ctx.save();
        ctx.lineCap = "round";

        for (const f of fields) {
            let intensity;

            if (f.source === "V1") {
                intensity = this.state.V1 / Math.max(this.state.V, 1);
            } else if (f.source === "V2") {
                intensity = this.state.V2 / Math.max(this.state.V, 1);
            } else {
                intensity = 0.85;
            }

            const alpha = 0.12 + 0.28 * intensity;

            ctx.strokeStyle = `rgba(56,189,248,${alpha})`;
            ctx.lineWidth = 1.6 + 2.2 * intensity;

            for (let i = 0; i < 7; i++) {
                const y = this.ny(f.y1 + (f.y2 - f.y1) * (i / 6));
                const wave = Math.sin(t * 3 + i * .8) * 3;

                ctx.beginPath();
                ctx.moveTo(this.nx(f.x1), y + wave);
                ctx.lineTo(this.nx(f.x2), y - wave);
                ctx.stroke();
            }
        }

        ctx.restore();
    }

    drawArmatureCharges(t) {
        const ctx = this.ctx;
        const maxQ = Math.max(this.state.Q1, this.state.Q2, 1);
        const normalized = {
            C1: Math.min(1, this.state.Q1 / maxQ),
            C2: Math.min(1, this.state.Q2 / maxQ)
        };

        const pulse = 0.86 + Math.sin(t * 5) * 0.14;
        const plates = this.geometry.plates;

        for (const plate of plates) {
            const q = normalized[plate.capacitor];
            const count = Math.max(3, Math.round(8 * q));

            for (let i = 0; i < count; i++) {
                const spread = (i - (count - 1) / 2) * 0.022;

let x = this.nx(plate.x);
let y = this.ny(plate.y);

if (plate.direction === "vertical") {
    y = this.ny(plate.y + spread);
} else {
    x = this.nx(plate.x + spread);
}
                const r = 7 + q * 2;

                const grad = ctx.createRadialGradient(x, y, 0, x, y, r * 2.9);

                if (plate.type === "plus") {
                    grad.addColorStop(0, `rgba(255,255,255,${.95 * pulse})`);
                    grad.addColorStop(.36, `rgba(239,68,68,${.82 * pulse})`);
                    grad.addColorStop(1, "rgba(239,68,68,0)");
                } else {
                    grad.addColorStop(0, `rgba(255,255,255,${.95 * pulse})`);
                    grad.addColorStop(.36, `rgba(37,99,235,${.86 * pulse})`);
                    grad.addColorStop(1, "rgba(37,99,235,0)");
                }

                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.arc(x, y, r * 2.9, 0, Math.PI * 2);
                ctx.fill();

                ctx.fillStyle = "rgba(255,255,255,.96)";
                ctx.font = "900 15px Arial";
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.fillText(plate.type === "plus" ? "+" : "−", x, y);
            }
        }
    }

    drawParticles(t) {
        const ctx = this.ctx;
        const modePaths = this.geometry.paths;

        ctx.save();
        ctx.globalCompositeOperation = "lighter";

        for (const p of this.particles.particles) {
            const path = modePaths[p.pathIndex % modePaths.length];
            const point = PathEngine.pointOnPolyline(path, p.progress);

            const x = this.nx(point.x);
            const y = this.ny(point.y) + Math.sin(p.phase) * 1.2;
            const radius = p.radius + Math.sin(t * 7 + p.phase) * .4;

            const glow = ctx.createRadialGradient(x, y, 0, x, y, radius * 5.5);
            glow.addColorStop(0, "rgba(255,255,255,1)");
            glow.addColorStop(.28, "rgba(125,211,252,.9)");
            glow.addColorStop(1, "rgba(56,189,248,0)");

            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(x, y, radius * 5.5, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = "rgba(255,255,255,.98)";
            ctx.beginPath();
            ctx.arc(x, y, radius, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.restore();
    }

    drawAnimatedArrows(t) {
        const ctx = this.ctx;
        const paths = this.geometry.paths;

        ctx.save();
        ctx.strokeStyle = "rgba(14,165,233,.75)";
        ctx.fillStyle = "rgba(14,165,233,.75)";
        ctx.lineWidth = 2;
        ctx.globalCompositeOperation = "lighter";

        for (let i = 0; i < 8; i++) {
            const path = paths[i % paths.length];
            const point = PathEngine.pointOnPolyline(path, (t * .08 + i / 8) % 1);

            const x = this.nx(point.x);
            const y = this.ny(point.y);
            const a = point.angle;
            const size = 9;

            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(a);

            ctx.beginPath();
            ctx.moveTo(size, 0);
            ctx.lineTo(-size * .55, -size * .55);
            ctx.lineTo(-size * .2, 0);
            ctx.lineTo(-size * .55, size * .55);
            ctx.closePath();
            ctx.fill();

            ctx.restore();
        }

        ctx.restore();
    }
}

class UIController {
    constructor(model, canvasEngine) {
        this.model = model;
        this.canvasEngine = canvasEngine;

        this.c1Slider = DOM.get("c1");
        this.c2Slider = DOM.get("c2");
        this.voltSlider = DOM.get("volt");

        this.c1Val = DOM.get("c1Val");
        this.c2Val = DOM.get("c2Val");
        this.vVal = DOM.get("vVal");

        this.ceqOut = DOM.get("ceqOut");
        this.qOut = DOM.get("qOut");
        this.v1Out = DOM.get("v1Out");
        this.v2Out = DOM.get("v2Out");
        this.q1Out = DOM.get("q1Out");
        this.q2Out = DOM.get("q2Out");
        this.eOut = DOM.get("eOut");

        this.note = DOM.get("note");
        this.modeLabel = DOM.get("modeLabel");
        this.toggleMode = DOM.get("toggleMode");

        this.seriesImage = DOM.get("seriesImage");
        this.parallelImage = DOM.get("parallelImage");

        this.labelC1 = DOM.get("labelC1");
        this.labelC2 = DOM.get("labelC2");
        this.overlayC1Value = DOM.get("overlayC1Value");
        this.overlayC2Value = DOM.get("overlayC2Value");

        this.voltageV1 = DOM.get("voltageV1");
        this.voltageV2 = DOM.get("voltageV2");
        this.chargeQ1 = DOM.get("chargeQ1");
        this.chargeQ2 = DOM.get("chargeQ2");

        this.formulaMain = DOM.get("formulaMain");
        this.formulaQ = DOM.get("formulaQ");
        this.formulaE = DOM.get("formulaE");

        this.circuitHint = DOM.get("circuitHint");
        this.physicsRule = DOM.get("physicsRule");
        this.chargeAnimationBtn = DOM.get("chargeAnimationBtn");
    }

    init() {
        this.toggleMode.addEventListener("click", () => {
            this.model.toggleMode();
            this.update();
            this.canvasEngine.animateCharge();
        });

        [this.c1Slider, this.c2Slider, this.voltSlider].forEach(slider => {
            slider.addEventListener("input", () => this.update());
        });

        this.chargeAnimationBtn.addEventListener("click", () => {
            this.canvasEngine.animateCharge();
            this.chargeAnimationBtn.disabled = true;
            setTimeout(() => this.chargeAnimationBtn.disabled = false, 450);
        });

        this.update();
        this.canvasEngine.start();
    }

    fmt(value) {
        return Number(value).toFixed(2).replace(".00", "");
    }

    readInputs() {
        return {
            C1: Number(this.c1Slider.value),
            C2: Number(this.c2Slider.value),
            V: Number(this.voltSlider.value)
        };
    }

    pop(el) {
        el.classList.remove("value-pop");
        void el.offsetWidth;
        el.classList.add("value-pop");
    }

    place(el, position) {
        el.style.left = `${position.x}%`;
        el.style.top = `${position.y}%`;
    }

    updateImagesAndLabels(r) {
        const g = GEOMETRY[r.mode];
        const p = g.overlay;

        if (r.mode === "series") {
            this.seriesImage.classList.add("active");
            this.parallelImage.classList.remove("active");
            this.modeLabel.textContent = "SERIE";

            this.note.textContent = "In serie la carica è uguale su entrambi i condensatori, mentre la tensione totale si divide.";
            this.circuitHint.textContent = "SERIE: la carica Q è uguale su C₁ e C₂; la tensione si divide tra le due armature.";
            this.physicsRule.innerHTML = "Q₁ = Q₂ = Q";
            this.formulaMain.innerHTML = `1/Ceq = 1/C₁ + 1/C₂ → Ceq = <strong>${this.fmt(r.Ceq)} μF</strong>`;
        } else {
            this.seriesImage.classList.remove("active");
            this.parallelImage.classList.add("active");
            this.modeLabel.textContent = "PARALLELO";

            this.note.textContent = "In parallelo la tensione è uguale su entrambi i condensatori, mentre la carica totale si distribuisce.";
            this.circuitHint.textContent = "PARALLELO: la tensione V è uguale su C₁ e C₂; la carica si divide in base alla capacità.";
            this.physicsRule.innerHTML = "V₁ = V₂ = V";
            this.formulaMain.innerHTML = `Ceq = C₁ + C₂ → Ceq = <strong>${r.C1}</strong> + <strong>${r.C2}</strong> = <strong>${this.fmt(r.Ceq)} μF</strong>`;
        }

        this.place(this.labelC1, p.C1);
        this.place(this.labelC2, p.C2);
        this.place(this.voltageV1, p.V1);
        this.place(this.voltageV2, p.V2);
        this.place(this.chargeQ1, p.Q1);
        this.place(this.chargeQ2, p.Q2);

        this.physicsRule.className = "physics-rule active";
    }

    update() {
        const { C1, C2, V } = this.readInputs();
        const r = this.model.calculate(C1, C2, V);

        this.c1Val.textContent = `${r.C1} μF`;
        this.c2Val.textContent = `${r.C2} μF`;
        this.vVal.textContent = `${r.V} V`;

        this.overlayC1Value.textContent = `${r.C1} μF`;
        this.overlayC2Value.textContent = `${r.C2} μF`;

        this.ceqOut.textContent = `${this.fmt(r.Ceq)} μF`;
        this.qOut.textContent = `${this.fmt(r.Q)} μC`;
        this.v1Out.textContent = `${this.fmt(r.V1)} V`;
        this.v2Out.textContent = `${this.fmt(r.V2)} V`;
        this.q1Out.textContent = `${this.fmt(r.Q1)} μC`;
        this.q2Out.textContent = `${this.fmt(r.Q2)} μC`;
        this.eOut.textContent = `${this.fmt(r.E)} μJ`;

        this.voltageV1.textContent = `V₁ = ${this.fmt(r.V1)} V`;
        this.voltageV2.textContent = `V₂ = ${this.fmt(r.V2)} V`;
        this.chargeQ1.textContent = `Q₁ = ${this.fmt(r.Q1)} μC`;
        this.chargeQ2.textContent = `Q₂ = ${this.fmt(r.Q2)} μC`;

        [
            this.ceqOut,
            this.qOut,
            this.v1Out,
            this.v2Out,
            this.q1Out,
            this.q2Out,
            this.eOut
        ].forEach(el => this.pop(el));

        this.updateImagesAndLabels(r);

        this.formulaQ.innerHTML = `Q = Ceq · V → Q = <strong>${this.fmt(r.Ceq)}</strong> · <strong>${r.V}</strong> = <strong>${this.fmt(r.Q)} μC</strong>`;
        this.formulaE.innerHTML = `E = 1/2 · Ceq · V² → E = 1/2 · <strong>${this.fmt(r.Ceq)}</strong> · <strong>${r.V}</strong>² = <strong>${this.fmt(r.E)} μJ</strong>`;

        this.canvasEngine.setState(r);
    }
}

class App {
    constructor() {
        const model = new PhysicsModel();
        const canvas = DOM.get("circuitCanvas");
        const canvasEngine = new CanvasEngine(canvas);

        this.ui = new UIController(model, canvasEngine);
    }

    start() {
        this.ui.init();
    }
}

document.addEventListener("DOMContentLoaded", () => {
    new App().start();
});