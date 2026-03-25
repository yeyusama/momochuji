/**
 * 与 Tiled 地图 tiled.tmx 一致：width=30 height=20 tile 64×64。
 * 日后若 chunk 尺寸有变，请同时改 Tiled 导出与此处常数。
 *
 * 流式用 tmx（tiled_chunk_0/1）默认空对象层，避免多块重复同一对象碰撞体。
 * 若需要地形阻挡，请另做：瓦片碰撞、单独逻辑网格，或仅在中心块挂带对象的地图。
 */
export const ChunkGridConfig = {
    tileWidthPx: 64,
    tileHeightPx: 64,
    /** 单块 chunk 的 tile 列数、行数（所有可拼接 TMX 须相同） */
    chunkTilesW: 30,
    chunkTilesH: 20,

    /** 玩家所在 chunk 周围加载半径（1 => 3×3，2 => 5×5） */
    loadRadius: 2,

    /**
     * 当 WorldChunkManager 未在编辑器填入 chunkAssets 时，按 UUID 加载（与本仓库 res/map 下 tmx 的 .meta 一致）。
     * 添加新区块资源后把 uuid 追加到此数组，并与 ChunkBiomeResolver 中 biome 数量对齐。
     */
    /** 流式专用：与 tiled.tmx 同尺寸，对象层为空，避免多块重复生成碰撞体。可在 Tiled 中改贴图做 biome1。 */
    fallbackChunkAssetUuids: [
        '8d4e9a12-3c5b-4e6f-a7b8-9012abcdef01',
        '9e5f0b23-4d6c-5f7a-b8c9-012345678902',
    ] as const,
};

export function chunkPixelWidth(): number {
    return ChunkGridConfig.chunkTilesW * ChunkGridConfig.tileWidthPx;
}

export function chunkPixelHeight(): number {
    return ChunkGridConfig.chunkTilesH * ChunkGridConfig.tileHeightPx;
}
