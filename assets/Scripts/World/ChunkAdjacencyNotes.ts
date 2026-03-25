/**
 * Tiled 接缝约定（美术 / 关卡同学在编辑器中遵守）：
 *
 * 1. 所有参与流式拼接的地图必须为相同 map 宽高（格）与相同 tile 尺寸（像素）。
 * 2. 每种 biome 预留最外 1～n 圈为「接缝带」，仅允许与邻接表中声明的类型贴邻。
 * 3. 建议先做 2×2 四块：两种 biome 各两块，检查四角与四边无错位、无透明缝。
 *
 * 邻接表（示例，可按项目扩展）：
 * - biome0 ↔ biome0, biome1
 * - biome1 ↔ biome0, biome1
 *
 * 若随机或程序化选块，勿生成不允许的 (A|B) 边界组合。
 */
export const ChunkAdjacencyAllowed: Record<number, readonly number[]> = {
    0: [0, 1],
    1: [0, 1],
};
