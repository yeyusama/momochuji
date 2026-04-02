import { PerlinNoise2D } from '../Noise/PerlinNoise2D.ts';
import { WorldProcGenConfig } from '../../Config/WorldProcGenConfig.ts';

/** 噪声采样参数 */
export type NoiseFieldParams = {
    scale: number;
    octaves: number;
    persistence: number;
    lacunarity: number;
};

export type EnvironmentSample = {
    tempRaw: number;
    soilRaw: number;
    moistRaw: number;
    temperature: number;
    soil: number;
    moisture: number;
};

function mergeField(
    base: NoiseFieldParams,
    override?: Partial<Pick<NoiseFieldParams, 'scale'>>,
): NoiseFieldParams {
    if (!override?.scale) return { ...base };
    return { ...base, scale: override.scale };
}

/**
 * 三种独立柏林场：温度、土壤深度、湿润度基底。
 * 土壤与湿度会按温度做简单绑定（高温放大湿润信号、土壤向温带略集中）。
 */
export class WorldEnvironmentSampler {
    private _tempNoise: PerlinNoise2D;
    private _soilNoise: PerlinNoise2D;
    private _moistNoise: PerlinNoise2D;

    private _tempP: NoiseFieldParams;
    private _soilP: NoiseFieldParams;
    private _moistP: NoiseFieldParams;

    private _latitudeInfluence: number;

    constructor(worldSeed: number) {
        const cfg = WorldProcGenConfig.envNoise;
        const def = cfg.defaultField;
        const base: NoiseFieldParams = {
            scale: def.scale,
            octaves: def.octaves,
            persistence: def.persistence,
            lacunarity: def.lacunarity,
        };

        const s = worldSeed >>> 0;
        this._tempNoise = new PerlinNoise2D(s ^ 0x2f693b52);
        this._soilNoise = new PerlinNoise2D(s ^ 0x6a8faf91);
        this._moistNoise = new PerlinNoise2D(s ^ 0xc0fbc31a);
        this._tempP = mergeField(base, cfg.temperature);
        this._soilP = mergeField(base, cfg.soil);
        this._moistP = mergeField(base, cfg.moisture);
        this._latitudeInfluence = cfg.latitudeInfluence;
    }

    sampleWorldTile(gx: number, gy: number): EnvironmentSample {
        const { scale: ts, octaves: to, persistence: tp, lacunarity: tl } = this._tempP;
        const { scale: ss, octaves: so, persistence: sp, lacunarity: sl } = this._soilP;
        const { scale: ms, octaves: mo, persistence: mp, lacunarity: ml } = this._moistP;

        const tempRaw = this._tempNoise.fbm(gx * ts, gy * ts, to, tp, tl);
        const soilRaw = this._soilNoise.fbm(gx * ss + 19.7, gy * ss - 8.3, so, sp, sl);
        const moistRaw = this._moistNoise.fbm(gx * ms - 41.2, gy * ms + 12.1, mo, mp, ml);

        const latBias = gy * this._latitudeInfluence;
        let temperature = tempRaw - latBias;
        temperature = clamp01(temperature);

        const tempCenterDist = Math.abs(temperature - 0.48);
        let soil = soilRaw * (0.72 + 0.28 * (1 - tempCenterDist));
        soil = clamp01(soil);

        let moisture = moistRaw;
        moisture *= 0.62 + 0.38 * (0.35 + 0.65 * temperature);
        if (moistRaw > 0.62 && temperature > 0.52) {
            moisture += 0.06 * (moistRaw - 0.62) * (temperature - 0.52);
        }
        if (temperature < 0.28) {
            moisture *= 0.88;
        }
        moisture = clamp01(moisture);

        return { tempRaw, soilRaw, moistRaw, temperature, soil, moisture };
    }
}

function clamp01(v: number): number {
    if (v < 0) return 0;
    if (v > 1) return 1;
    return v;
}
