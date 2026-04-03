import {
    _decorator,
    assetManager,
    Component,
    Layers,
    Node,
    TiledMap,
    TiledMapAsset,
    UITransform,
} from 'cc';
import { BattleContext } from '../BattleContext.ts';
import { BattlePause } from '../BattlePause.ts';
import { ChunkGridConfig, chunkPixelHeight, chunkPixelWidth } from '../Config/ChunkGridConfig.ts';
import { ChunkBiomeResolver } from './ChunkBiomeResolver.ts';
import { ChunkDecorationService } from './ProcGen/ChunkDecorationService.ts';

const { ccclass, property } = _decorator;

type ChunkKey = string;

@ccclass('WorldChunkManager')
export class WorldChunkManager extends Component {
    /** 若为空则从 ChunkGridConfig.fallbackChunkAssetUuids 加载 */
    @property([TiledMapAsset])
    chunkAssets: TiledMapAsset[] = [];

    @property
    enableStreaming = true;

    /** 世界种子：相同种子下噪声与装饰分布一致 */
    @property
    worldSeed = 20260213;

    @property
    useProceduralDecor = true;

    private _resolver = new ChunkBiomeResolver();
    private _resolved: TiledMapAsset[] = [];
    private _ready = false;
    private _lastCx = NaN;
    private _lastCy = NaN;
    private _active = new Map<ChunkKey, Node>();
    private _pool: Node[] = [];

    private _chunkW = 0;
    private _chunkH = 0;

    private _decor: ChunkDecorationService | null = null;
    private _decorApplyPending = false;
    private _decorRebuildQueued = false;
    /** 所有装饰物的统一根节点，保证在底图 chunk 之上渲染 */
    private _decorRoot: Node | null = null;

    onLoad() {
        this._chunkW = chunkPixelWidth();
        this._chunkH = chunkPixelHeight();

        if (this.useProceduralDecor) {
            this._decor = new ChunkDecorationService(this.worldSeed);
            this._decor.startLoad(() => {
                this._decorApplyPending = true;
            });
        }

        if (this.chunkAssets.length > 0) {
            this._resolved = this.chunkAssets.filter((a) => !!a);
            this._finishInit();
        } else {
            this._loadFallbacks();
        }
    }

    private _loadFallbacks() {
        const uuids = [...ChunkGridConfig.fallbackChunkAssetUuids];
        if (uuids.length === 0) {
            this._finishInit();
            return;
        }
        let remaining = uuids.length;
        const byIndex: (TiledMapAsset | null)[] = uuids.map(() => null);
        uuids.forEach((uuid, i) => {
            assetManager.loadAny({ uuid }, TiledMapAsset, (err, asset) => {
                if (!err && asset) {
                    byIndex[i] = asset;
                }
                remaining--;
                if (remaining === 0) {
                    this._resolved = byIndex.filter((a): a is TiledMapAsset => !!a);
                    this._finishInit();
                }
            });
        });
    }

    private _finishInit() {
        if (!this.enableStreaming || this._resolved.length === 0) {
            this._ready = false;
            return;
        }
        this._ready = true;
        this._hideLegacyMap();

        // 创建统一的装饰根节点（须始终在兄弟节点中排最后，否则后创建的 Chunk 会盖住装饰）
        if (!this._decorRoot) {
            this._decorRoot = new Node('DecorRoot');
            this._decorRoot.layer = Layers.Enum.UI_2D;
            this.node.addChild(this._decorRoot);
            if (this._decor) {
                this._decor.setRoot(this._decorRoot);
            }
        }

        const r = ChunkGridConfig.loadRadius;
        const n = (2 * r + 1) * (2 * r + 1);
        for (let i = 0; i < n; i++) {
            this._pool.push(this._createChunkNode());
        }

        this._ensureDecorRootOnTop();
    }

    /** 保证 DecorRoot 在所有 Chunk 之上渲染（后添加的子节点会盖住先添加的） */
    private _ensureDecorRootOnTop() {
        if (!this._decorRoot?.isValid) return;
        this._decorRoot.setSiblingIndex(this.node.children.length - 1);
    }

    private _hideLegacyMap() {
        const parent = this.node.parent;
        const legacy =
            parent?.getChildByName('map') ??
            parent?.getChildByName('Map') ??
            this.node.parent?.parent?.getChildByName('map');
        if (legacy) {
            legacy.active = false;
        }
    }

    private _createChunkNode(): Node {
        const n = new Node('Chunk');
        n.layer = Layers.Enum.UI_2D;
        const ui = n.addComponent(UITransform);
        ui.setContentSize(this._chunkW, this._chunkH);
        ui.setAnchorPoint(0.5, 0.5);
        n.addComponent(TiledMap);
        this.node.addChild(n);
        this._ensureDecorRootOnTop();
        n.active = false;
        return n;
    }

    update() {
        if (!this._ready || !BattleContext.ndPlayer?.isValid) {
            return;
        }
        if (BattlePause.isPaused) {
            return;
        }

        if (this._decorApplyPending && this._decor?.isReady) {
            this._decorApplyPending = false;
            this._queueDecorRebuild();
        }

        const wx = BattleContext.ndPlayer.worldPosition.x;
        const wy = BattleContext.ndPlayer.worldPosition.y;
        const cx = Math.floor((wx + this._chunkW * 0.5) / this._chunkW);
        const cy = Math.floor((wy + this._chunkH * 0.5) / this._chunkH);
        if (cx === this._lastCx && cy === this._lastCy) {
            return;
        }
        this._lastCx = cx;
        this._lastCy = cy;
        this._refresh(cx, cy);
    }

    private _key(cx: number, cy: number): ChunkKey {
        return `${cx},${cy}`;
    }

    private _parseKey(key: ChunkKey): { cx: number; cy: number } {
        if (key == null || typeof key !== 'string') {
            return { cx: 0, cy: 0 };
        }
        const [a, b] = key.split(',').map(Number);
        return { cx: a, cy: b };
    }

    private _refresh(centerX: number, centerY: number) {
        const r = ChunkGridConfig.loadRadius;
        const needed = new Set<ChunkKey>();
        for (let dy = -r; dy <= r; dy++) {
            for (let dx = -r; dx <= r; dx++) {
                needed.add(this._key(centerX + dx, centerY + dy));
            }
        }

        // 避免微信等部分环境下 for...of 解构 Map 项时 key 异常为 undefined
        const toRelease: Array<{ key: ChunkKey; node: Node }> = [];
        this._active.forEach((node, key) => {
            if (!needed.has(key)) {
                toRelease.push({ key, node });
            }
        });
        for (const { key, node } of toRelease) {
            this._release(key, node);
            this._active.delete(key);
        }

        for (let dy = -r; dy <= r; dy++) {
            for (let dx = -r; dx <= r; dx++) {
                const cx = centerX + dx;
                const cy = centerY + dy;
                const key = this._key(cx, cy);
                if (this._active.has(key)) {
                    continue;
                }
                const node = this._acquire();
                const biome = this._resolver.resolveBiomeIndex(cx, cy, this._resolved.length);
                const asset = this._resolved[biome] ?? this._resolved[0];
                const tm = node.getComponent(TiledMap)!;
                tm.tmxAsset = asset;
                // 关闭瓦片裁剪，避免 chunk 边界出现 1px 缝线/颜色差（常见原因是 culling 在相邻 chunk 边缘裁掉像素）
                (tm as any).enableCulling = false;
                (tm as any).cleanupImageCache = false;
                node.setPosition(cx * this._chunkW, cy * this._chunkH, 0);
                node.active = true;
                this._active.set(key, node);
            }
        }

        // 先让这一轮底图切换完成，再在下一帧统一绘制装饰物，避免“底图覆盖装饰/排序抖动”
        this._queueDecorRebuild();
    }

    private _applyDecorToChunk(node: Node, cx: number, cy: number) {
        if (!this.useProceduralDecor || !this._decor?.isReady) return;
        this._decor.populateChunkDecor(node, cx, cy, this.worldSeed);
    }

    private _queueDecorRebuild() {
        if (!this.useProceduralDecor) return;
        if (!this._decor || !this._decor.isReady) return;
        if (this._decorRebuildQueued) return;
        this._decorRebuildQueued = true;

        // 下一帧统一刷装饰
        this.scheduleOnce(() => {
            this._decorRebuildQueued = false;
            this._active.forEach((node, key) => {
                const { cx, cy } = this._parseKey(key);
                this._applyDecorToChunk(node, cx, cy);
            });
        }, 0);
    }

    private _acquire(): Node {
        const n = this._pool.pop();
        if (n) {
            return n;
        }
        return this._createChunkNode();
    }

    private _release(key: ChunkKey, n: Node) {
        const { cx, cy } = this._parseKey(key);
        this._decor?.clearChunkDecorForChunk(cx, cy);
        n.active = false;
        this._pool.push(n);
    }

    /** 例如升级后需立刻按新规则重算 biome 时调用，会在下一帧重刷加载窗 */
    public invalidateStreamingCenter() {
        this._lastCx = NaN;
        this._lastCy = NaN;
    }
}
