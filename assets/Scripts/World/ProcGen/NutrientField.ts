import { PerlinNoise2D } from '../Noise/PerlinNoise2D.ts';

export type NutrientFieldConfig = {
    maxNutrient: number;
    scale: number;
    fbm: {
        octaves: number;
        persistence: number;
        lacunarity: number;
    };
};

/**
 * 第四维：养分。基底由噪声给出；消耗后写入增量表，实现“附近养分被植物拿走”。
 * 采样键为世界 tile 坐标（整数）。
 */
export class NutrientField {
    private _noise: PerlinNoise2D;
    private _deltas = new Map<string, number>();
    readonly maxNutrient: number;
    readonly scale: number;
    private _fbm: NutrientFieldConfig['fbm'];

    constructor(seed: number, cfg: NutrientFieldConfig) {
        this._noise = new PerlinNoise2D((seed ^ 0x85ebca6b) >>> 0);
        this.maxNutrient = cfg.maxNutrient;
        this.scale = cfg.scale;
        this._fbm = cfg.fbm;
    }

    private key(gx: number, gy: number): string {
        return `${gx},${gy}`;
    }

    baseNutrient(gx: number, gy: number): number {
        const { octaves, persistence, lacunarity } = this._fbm;
        const n = this._noise.fbm(gx * this.scale, gy * this.scale, octaves, persistence, lacunarity);
        return n * this.maxNutrient;
    }

    getNutrient(gx: number, gy: number): number {
        const b = this.baseNutrient(gx, gy);
        const d = this._deltas.get(this.key(gx, gy)) ?? 0;
        return Math.max(0, b + d);
    }

    /**
     * 尝试在 (gx,gy) 消耗养分；成功时在周围累加负增量。
     */
    tryConsume(gx: number, gy: number, cost: number, radius = 2): boolean {
        if (cost <= 0) return true;
        if (this.getNutrient(gx, gy) < cost) {
            return false;
        }
        const positions: { x: number; y: number; w: number }[] = [];
        let wsum = 0;
        for (let dy = -radius; dy <= radius; dy++) {
            for (let dx = -radius; dx <= radius; dx++) {
                const d2 = dx * dx + dy * dy;
                if (d2 > radius * radius) continue;
                const w = 1 / (1 + d2);
                positions.push({ x: gx + dx, y: gy + dy, w });
                wsum += w;
            }
        }
        if (wsum <= 0) return false;
        for (const p of positions) {
            const k = this.key(p.x, p.y);
            const delta = (-cost * p.w) / wsum;
            this._deltas.set(k, (this._deltas.get(k) ?? 0) + delta);
        }
        return true;
    }

    clearDeltas(): void {
        this._deltas.clear();
    }
}
