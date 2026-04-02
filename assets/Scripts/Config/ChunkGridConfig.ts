/**
 * 与 `assets/TiledMap/map.tmx` 一致：width=45 height=80 tile 16×16（整图即一块流式单元）。
 * 若 Tiled 导出尺寸有变，请同步修改此处。
 *
 * 无限地图：多块 chunk 共用同一张 TMX 资源平铺；程序化装饰按世界 tile 坐标采样噪声。
 */
export const ChunkGridConfig = {
    tileWidthPx: 16,
    tileHeightPx: 16,
    /** 单块 chunk 的 tile 列数、行数（所有可拼接 TMX 须相同） */
    chunkTilesW: 45,
    chunkTilesH: 80,

    /** 玩家所在 chunk 周围加载半径（1 => 3×3，2 => 5×5） */
    loadRadius: 2,

    /**
     * 当 WorldChunkManager 未在编辑器填入 chunkAssets 时，按 UUID 加载（与 .tmx 的 .meta 一致）。
     */
    fallbackChunkAssetUuids: ['3d9cc47f-55f6-4daf-9508-71d16e1fae15'] as const,
};

export function chunkPixelWidth(): number {
    return ChunkGridConfig.chunkTilesW * ChunkGridConfig.tileWidthPx;
}

export function chunkPixelHeight(): number {
    return ChunkGridConfig.chunkTilesH * ChunkGridConfig.tileHeightPx;
}
