import { Layers, Node, resources, Sprite, SpriteFrame, UITransform } from 'cc';
import { ChunkGridConfig, chunkPixelHeight, chunkPixelWidth } from '../../Config/ChunkGridConfig.ts';
import {
    getPlanDecorScaleMultiplierXY,
    PlanSpriteIds,
    WorldProcGenConfig,
} from '../../Config/WorldProcGenConfig.ts';
import { classifyDecoration, type PlanSpriteId } from './DecorClassifier.ts';
import { NutrientField } from './NutrientField.ts';
import { WorldEnvironmentSampler } from './WorldEnvironmentSampler.ts';

function hash01(seed: number, x: number, y: number, salt: number): number {
    let h = (seed ^ (x * 374761393) ^ (y * 668265263) ^ (salt * 1442695041)) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return (h >>> 0) / 4294967296;
}

/**
 * 加载 plans 下图集，并在全局 DecorRoot 下按 chunk 布设装饰 Sprite。
 */
export class ChunkDecorationService {
    readonly sampler: WorldEnvironmentSampler;
    readonly nutrients: NutrientField;

    private _spawnedAt = new Set<string>();
    private _cellDecor = new Map<string, PlanSpriteId>();

    private _frames = new Map<PlanSpriteId, SpriteFrame>();
    private _ready = false;
    private _loading = false;
    private _root: Node | null = null;

    constructor(worldSeed: number) {
        this.sampler = new WorldEnvironmentSampler(worldSeed);
        const ncfg = WorldProcGenConfig.nutrient;
        this.nutrients = new NutrientField(worldSeed ^ ncfg.seedXor, {
            maxNutrient: ncfg.max,
            scale: ncfg.noiseScale,
            fbm: { ...ncfg.fbm },
        });
    }

    get isReady(): boolean {
        return this._ready;
    }

    setRoot(root: Node) {
        this._root = root;
    }

    startLoad(onDone?: (err: Error | null) => void): void {
        if (this._ready || this._loading) {
            onDone?.(null);
            return;
        }
        this._loading = true;
        const folder = WorldProcGenConfig.decorResourcesFolder;
        let pending = PlanSpriteIds.length;
        let failed: Error | null = null;

        for (const id of PlanSpriteIds) {
            const tryUrls = [`${folder}/${id}`, `${folder}/${id}/spriteFrame`];
            let doneThis = false;

            const tryLoadIndex = (idx: number) => {
                if (doneThis) return;
                const url = tryUrls[idx];
                resources.load(url, SpriteFrame, (err, sf) => {
                    if (!doneThis) {
                        if (err) {
                            failed = failed ?? err;
                        } else if (sf) {
                            this._frames.set(id, sf);
                            doneThis = true;
                        }
                    }

                    if (doneThis) {
                        pending--;
                    } else {
                        if (idx + 1 < tryUrls.length) {
                            tryLoadIndex(idx + 1);
                            return;
                        }
                        pending--;
                    }

                    if (pending <= 0) {
                        this._loading = false;
                        this._ready = this._frames.size > 0;
                        onDone?.(failed);
                    }
                });
            };

            tryLoadIndex(0);
        }
    }

    clearChunkDecorForChunk(cx: number, cy: number): void {
        if (!this._root) return;
        const overlayName = `DecorOverlay_${cx}_${cy}`;
        const overlay = this._root.getChildByName(overlayName);
        overlay?.removeFromParent();
    }

    populateChunkDecor(chunkNode: Node, cx: number, cy: number, worldSeed: number): void {
        if (!this._ready || !this._root) return;

        const dcfg = WorldProcGenConfig.decor;
        const chunkWorldPos = chunkNode.worldPosition.clone();
        const overlayName = `DecorOverlay_${cx}_${cy}`;

        let overlay = this._root.getChildByName(overlayName);
        if (!overlay) {
            overlay = new Node(overlayName);
            overlay.layer = Layers.Enum.UI_2D;
            const ui = overlay.addComponent(UITransform);
            ui.setContentSize(chunkPixelWidth(), chunkPixelHeight());
            ui.setAnchorPoint(0.5, 0.5);
            this._root.addChild(overlay);
        }
        overlay.removeAllChildren();
        overlay.setWorldPosition(chunkWorldPos);

        const tw = ChunkGridConfig.tileWidthPx;
        const th = ChunkGridConfig.tileHeightPx;
        const mw = chunkPixelWidth();
        const mh = chunkPixelHeight();
        const stride = dcfg.sampleStride;
        const baseChance = dcfg.baseSpawnChance;
        const jitterF = dcfg.positionJitterTileFactor;
        const { min: scMin, range: scRange } = dcfg.scaleRandom;
        const minNutrientRatio = dcfg.minNutrientRatio;
        const consumeR = WorldProcGenConfig.nutrient.consumeRadius;

        const wTiles = ChunkGridConfig.chunkTilesW;
        const hTiles = ChunkGridConfig.chunkTilesH;

        for (let ly = 0; ly < hTiles; ly += stride) {
            for (let lx = 0; lx < wTiles; lx += stride) {
                const gx = cx * wTiles + lx;
                const gy = cy * hTiles + ly;
                const cellKey = `${gx},${gy}`;

                const roll = hash01(worldSeed, gx, gy, 1);
                if (roll > baseChance) continue;

                let spriteId: PlanSpriteId | null = null;
                if (this._spawnedAt.has(cellKey)) {
                    spriteId = this._cellDecor.get(cellKey) ?? null;
                    if (!spriteId) continue;
                } else {
                    const env = this.sampler.sampleWorldTile(gx, gy);
                    const r1 = hash01(worldSeed, gx, gy, 2);
                    const r2 = hash01(worldSeed, gx, gy, 3);
                    const pick = classifyDecoration(env, r1, r2);
                    if (!pick) continue;

                    const minNutrient = pick.nutrientCost * minNutrientRatio;
                    if (this.nutrients.getNutrient(gx, gy) < minNutrient) continue;
                    if (!this.nutrients.tryConsume(gx, gy, pick.nutrientCost, consumeR)) continue;
                    this._spawnedAt.add(cellKey);
                    this._cellDecor.set(cellKey, pick.spriteId);
                    spriteId = pick.spriteId;
                }

                const frame = this._frames.get(spriteId);
                if (!frame) continue;

                const spNode = new Node(spriteId);
                spNode.layer = Layers.Enum.UI_2D;
                spNode.addComponent(UITransform);
                const spr = spNode.addComponent(Sprite);
                spr.spriteFrame = frame;
                spr.sizeMode = Sprite.SizeMode.RAW;

                const jitterX = (hash01(worldSeed, gx, gy, 4) - 0.5) * tw * jitterF;
                const jitterY = (hash01(worldSeed, gx, gy, 5) - 0.5) * th * jitterF;

                const localX = -mw * 0.5 + (lx + 0.5) * tw + jitterX;
                const localY = mh * 0.5 - (ly + 0.5) * th + jitterY;
                spNode.setPosition(localX, localY, 0);

                const scBase = scMin + hash01(worldSeed, gx, gy, 6) * scRange;
                const groupMul = getPlanDecorScaleMultiplierXY(spriteId);
                spNode.setScale(scBase * groupMul.x, scBase * groupMul.y, 1);

                overlay.addChild(spNode);
            }
        }
    }
}
