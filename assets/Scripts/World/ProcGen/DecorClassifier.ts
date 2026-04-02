import type { EnvironmentSample } from './WorldEnvironmentSampler.ts';
import { WorldProcGenConfig, type PlanSpriteId } from '../../Config/WorldProcGenConfig.ts';

export type { PlanSpriteId };

export type DecorPick = {
    spriteId: PlanSpriteId;
    nutrientCost: number;
};

const MW = WorldProcGenConfig.classifier.mushroomWeights;
let _mushWeightSum = 0;
for (const m of MW) _mushWeightSum += m.w;

export function pickMushroomVariant(r01: number): PlanSpriteId {
    let t = r01 * _mushWeightSum;
    for (const m of MW) {
        t -= m.w;
        if (t <= 0) return m.id;
    }
    return 'plans_3_1';
}

/**
 * 根据环境与局部随机值选择装饰；返回 null 表示本格不放。
 */
export function classifyDecoration(
    env: EnvironmentSample,
    r01: number,
    r02: number,
): DecorPick | null {
    const { temperature: T, soil: S, moisture: M } = env;
    const { soilBarren, soilTree, tempCold, tempHot, moistDry, moistWet } =
        WorldProcGenConfig.classifier.thresholds;

    const hot = T >= tempHot;
    const cold = T <= tempCold;
    const dry = M <= moistDry;
    const wet = M >= moistWet;

    if (hot && dry && S >= soilBarren && M < moistWet - 0.02) {
        if (r01 > 0.55) return { spriteId: 'plans_5_2', nutrientCost: 9 };
        return { spriteId: 'plans_5_1', nutrientCost: 6 };
    }

    if (S < soilBarren) {
        return null;
    }

    if (wet && T > 0.22 && T < 0.82 && S >= soilBarren) {
        if (!(hot && dry) && r02 < 0.42) {
            return { spriteId: pickMushroomVariant(r01), nutrientCost: 8 };
        }
    }

    if (S >= soilTree) {
        if (dry && (hot || T > 0.55)) {
            return { spriteId: 'plans_2_4', nutrientCost: 21 };
        }
        if (cold) {
            return { spriteId: 'plans_2_1', nutrientCost: 18 };
        }
        if (hot && !dry) {
            return { spriteId: 'plans_2_3', nutrientCost: 26 };
        }
        return { spriteId: 'plans_2_2', nutrientCost: 22 };
    }

    const t = (S - soilBarren) / Math.max(1e-3, soilTree - soilBarren);
    const mBoost = (M - moistDry) / Math.max(1e-3, moistWet - moistDry);
    const score = clamp01(t * 0.65 + clamp01(mBoost) * 0.35);

    if (score < 0.22) return { spriteId: 'plans_1_1', nutrientCost: 3 };
    if (score < 0.45) return { spriteId: 'plans_1_2', nutrientCost: 4 };
    if (score < 0.72) return { spriteId: 'plans_1_3', nutrientCost: 5 };
    return { spriteId: 'plans_1_4', nutrientCost: 6 };
}

function clamp01(v: number): number {
    if (v < 0) return 0;
    if (v > 1) return 1;
    return v;
}
