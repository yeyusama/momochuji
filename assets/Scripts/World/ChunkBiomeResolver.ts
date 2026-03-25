import { BattleContext } from '../BattleContext.ts';

/**
 * 按 chunk 与（可选）玩家等级决定使用哪张 TMX（biome 索引 → chunkAssets[i]）。
 * ringDistance：距原点 chunk 的切比雪夫距离，用于「近圈低级地块、远圈高级地块」。
 * playerLevel：来自 BattleContext.playerLevel，供环带向外扩张（等级越高，同等位置更早用上高 biome）。
 */
export class ChunkBiomeResolver {
    /** 每一层环至少覆盖的半径（chunk 格）；可被玩家等级抬高 */
    baseRingRadiusPerBiome = 2;

    /** 升级后每一级额外「向内保留」多少圈低级 biome（负值表示更快进入高级表） */
    levelRingBonus = 0.35;

    resolveBiomeIndex(chunkX: number, chunkY: number, loadedBiomeCount: number): number {
        const nBiomes = Math.max(1, loadedBiomeCount);

        const ringDist = Math.max(Math.abs(chunkX), Math.abs(chunkY));
        const level = BattleContext.playerLevel ?? 1;

        const effectiveRing = ringDist / Math.max(0.25, 1 + (level - 1) * this.levelRingBonus);
        let biome = Math.floor(effectiveRing / Math.max(1, this.baseRingRadiusPerBiome));
        if (biome < 0) biome = 0;
        if (biome >= nBiomes) biome = nBiomes - 1;
        return biome;
    }
}
