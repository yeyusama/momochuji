/**
 * 无限地图程序化生成（装饰 + 环境噪声 + 养分）的统一配置。
 * 调参时主要改本文件即可。
 */

/** 与 resources 下 `Img/plans/*.png` 命名一致 */
export const PlanSpriteIds = [
    'plans_1_1',
    'plans_1_2',
    'plans_1_3',
    'plans_1_4',
    'plans_2_1',
    'plans_2_2',
    'plans_2_3',
    'plans_2_4',
    'plans_3_1',
    'plans_3_2',
    'plans_3_3',
    'plans_3_4',
    'plans_3_5',
    'plans_3_6',
    'plans_5_1',
    'plans_5_2',
] as const;

export type PlanSpriteId = (typeof PlanSpriteIds)[number];

export const WorldProcGenConfig = {
    /** 装饰资源目录（相对 `assets/resources/`） */
    decorResourcesFolder: 'Img/plans',

    decor: {
        /** 采样步长（越大越稀疏、越省 draw call） */
        sampleStride: 4,
        /** 每个采样格尝试生成的基础概率 0..1 */
        baseSpawnChance: 0.1,
        /** 位置抖动：相对单格 tile 边长的比例 */
        positionJitterTileFactor: 0.35,
        /** 随机缩放基底：scBase = min + hash * range，再乘组别倍率 */
        scaleRandom: {
            min: 0.85,
            range: 0.35,
        },
        /**
         * 按 plans 组别统一 X/Y 缩放（最终 node.scale = scBase * groupScale）
         * 推荐相对关系：树最大 > 草本≈仙人掌 > 蘑菇略小于草本（可再微调 X≠Y 修正贴图比例）
         */
        groupScale: {
            /** plans_1_* 草本：比树小，与仙人掌同级 */
            grass: { x: 0.2, y: 0.23 },
            /** plans_2_* 树：最大 */
            tree: { x: 0.46, y: 0.5 },
            /** plans_3_* 蘑菇：比草本略小一点（也可改成与草本相同数值） */
            mushroom: { x: 0.4, y: 0.3 },
            /** plans_5_* 仙人掌：与草本差不多 */
            cactus: { x: 0.28, y: 0.3 },
        },
        /**
         * 单张 sprite 覆盖组别默认缩放（填了则优先于 groupScale）
         * 例：'plans_1_1': { x: 0.32, y: 0.28 }
         */
        spriteScaleOverrides: {
            /** 小树：比 groupScale.tree 略小，可按贴图再调 X/Y */
            plans_2_1: { x: 0.25, y: 0.16 },
            /** 小仙人掌：略小于 groupScale.cactus */
            plans_5_1: { x: 0.24, y: 0.22 },
            /** 大仙人掌：略大于 plans_5_1，仍接近草本体量 */
            plans_5_2: { x: 0.3, y: 0.42 },
        } as Partial<Record<PlanSpriteId, { x: number; y: number }>>,
        /** 判定能否扣养分：需 >= cost * 该比例 */
        minNutrientRatio: 0.92,
    },

    nutrient: {
        max: 100,
        /** 养分柏林场频率 */
        noiseScale: 0.065,
        /** 与 worldSeed 异或，使养分场独立 */
        seedXor: 0xdeadbeef,
        /** tryConsume 默认扩散半径（格） */
        consumeRadius: 2,
        /** 基底养分 fBm 参数 */
        fbm: {
            octaves: 3,
            persistence: 0.55,
            lacunarity: 2.05,
        },
    },

    classifier: {
        /** 环境分类阈值（与 DecorClassifier 逻辑一致） */
        thresholds: {
            soilBarren: 0.33,
            soilTree: 0.58,
            tempCold: 0.32,
            tempHot: 0.62,
            moistDry: 0.34,
            moistWet: 0.6,
        },
        /** 蘑菇 variants 权重（越大越常出现） */
        mushroomWeights: [
            { id: 'plans_3_1' as const, w: 2.6 },
            { id: 'plans_3_2' as const, w: 2.6 },
            { id: 'plans_3_3' as const, w: 1 },
            { id: 'plans_3_4' as const, w: 1 },
            { id: 'plans_3_5' as const, w: 2.2 },
            { id: 'plans_3_6' as const, w: 1 },
        ],
    },

    envNoise: {
        /** 世界 tile Y 越大越偏冷（纬度影响） */
        latitudeInfluence: 0.0022,
        /** 三通道共用的 fBm 默认参数 */
        defaultField: {
            scale: 0.045,
            octaves: 4,
            persistence: 0.5,
            lacunarity: 2.0,
        },
        /** 各通道 scale 覆盖（其余字段继承 defaultField） */
        temperature: { scale: 0.038 },
        soil: { scale: 0.055 },
        moisture: { scale: 0.048 },
    },
} as const;

export type ScaleXY = { x: number; y: number };

/** 最终装饰缩放：优先 sprite 覆盖，否则按 plans 前缀分组 */
export function getPlanDecorScaleMultiplierXY(
    spriteId: string,
): ScaleXY {
    const d = WorldProcGenConfig.decor;
    const override = d.spriteScaleOverrides[spriteId as PlanSpriteId];
    if (override) {
        return {
            x: override.x > 0 ? override.x : d.groupScale.grass.x,
            y: override.y > 0 ? override.y : d.groupScale.grass.y,
        };
    }
    if (spriteId.startsWith('plans_1_')) return d.groupScale.grass;
    if (spriteId.startsWith('plans_2_')) return d.groupScale.tree;
    if (spriteId.startsWith('plans_3_')) return d.groupScale.mushroom;
    if (spriteId.startsWith('plans_5_')) return d.groupScale.cactus;
    return d.groupScale.grass;
}
