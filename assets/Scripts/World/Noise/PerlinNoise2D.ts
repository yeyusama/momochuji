/** 二维柏林噪声 + fBm（输出约 0..1） */

function fade(t: number): number {
    return t * t * t * (t * (t * 6 - 15) + 10);
}

function lerp(a: number, b: number, t: number): number {
    return a + (b - a) * t;
}

function grad(hash: number, x: number, y: number): number {
    const h = hash & 3;
    return h === 0 ? x + y : h === 1 ? -x + y : h === 2 ? x - y : -x - y;
}

function mulberry32(seed: number): () => number {
    let t = seed >>> 0;
    return () => {
        t += 0x6d2b79f5;
        let r = Math.imul(t ^ (t >>> 15), 1 | t);
        r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
        return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
}

function buildPerm(seed: number): Uint8Array {
    const p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) p[i] = i;
    const rnd = mulberry32(seed);
    for (let i = 255; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [p[i], p[j]] = [p[j], p[i]];
    }
    const perm = new Uint8Array(512);
    for (let i = 0; i < 256; i++) {
        perm[i] = p[i];
        perm[i + 256] = p[i];
    }
    return perm;
}

export class PerlinNoise2D {
    private _perm: Uint8Array;

    constructor(seed: number) {
        this._perm = buildPerm(seed >>> 0);
    }

    /** 单 octave，约 -1..1 */
    raw(x: number, y: number): number {
        const X = Math.floor(x) & 255;
        const Y = Math.floor(y) & 255;
        const xf = x - Math.floor(x);
        const yf = y - Math.floor(y);
        const u = fade(xf);
        const v = fade(yf);
        const p = this._perm;
        const aa = p[X + p[Y]];
        const ab = p[X + p[Y + 1]];
        const ba = p[X + 1 + p[Y]];
        const bb = p[X + 1 + p[Y + 1]];
        const x1 = lerp(grad(aa, xf, yf), grad(ba, xf - 1, yf), u);
        const x2 = lerp(grad(ab, xf, yf - 1), grad(bb, xf - 1, yf - 1), u);
        return lerp(x1, x2, v);
    }

    /** fBm，归一化到 0..1 */
    fbm(
        x: number,
        y: number,
        octaves: number,
        persistence: number,
        lacunarity: number,
    ): number {
        let amp = 1;
        let freq = 1;
        let sum = 0;
        let norm = 0;
        const n = Math.max(1, Math.floor(octaves));
        for (let i = 0; i < n; i++) {
            const v = this.raw(x * freq, y * freq);
            sum += amp * v;
            norm += amp;
            amp *= persistence;
            freq *= lacunarity;
        }
        const t = sum / Math.max(1e-6, norm);
        return (t + 1) * 0.5;
    }
}
