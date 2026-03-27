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
import { ChunkGridConfig, chunkPixelHeight, chunkPixelWidth } from '../Config/ChunkGridConfig.ts';
import { ChunkBiomeResolver } from './ChunkBiomeResolver.ts';

const { ccclass, property } = _decorator;

type ChunkKey = string;

@ccclass('WorldChunkManager')
export class WorldChunkManager extends Component {
    /** 若为空则从 ChunkGridConfig.fallbackChunkAssetUuids 加载 */
    @property([TiledMapAsset])
    chunkAssets: TiledMapAsset[] = [];

    @property
    enableStreaming = false;

    private _resolver = new ChunkBiomeResolver();
    private _resolved: TiledMapAsset[] = [];
    private _ready = false;
    private _lastCx = NaN;
    private _lastCy = NaN;
    private _active = new Map<ChunkKey, Node>();
    private _pool: Node[] = [];

    private _chunkW = 0;
    private _chunkH = 0;

    onLoad() {
        this._chunkW = chunkPixelWidth();
        this._chunkH = chunkPixelHeight();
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
        // 保险保护：默认禁用流式 chunk，避免误加载失效 UUID 造成渲染异常。
        if (!this.enableStreaming || this._resolved.length === 0) {
            this._ready = false;
            return;
        }
        this._ready = true;
        this._hideLegacyMap();
        const r = ChunkGridConfig.loadRadius;
        const n = (2 * r + 1) * (2 * r + 1);
        for (let i = 0; i < n; i++) {
            this._pool.push(this._createChunkNode());
        }
    }

    private _hideLegacyMap() {
        const legacy = this.node.parent?.getChildByName('Map');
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
        n.active = false;
        return n;
    }

    update() {
        if (!this._ready || !BattleContext.ndPlayer?.isValid) {
            return;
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

    private _refresh(centerX: number, centerY: number) {
        const r = ChunkGridConfig.loadRadius;
        const needed = new Set<ChunkKey>();
        for (let dy = -r; dy <= r; dy++) {
            for (let dx = -r; dx <= r; dx++) {
                needed.add(this._key(centerX + dx, centerY + dy));
            }
        }

        for (const [key, node] of [...this._active.entries()]) {
            if (!needed.has(key)) {
                this._release(node);
                this._active.delete(key);
            }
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
                node.setPosition(cx * this._chunkW, cy * this._chunkH, 0);
                node.active = true;
                this._active.set(key, node);
            }
        }
    }

    private _acquire(): Node {
        const n = this._pool.pop();
        if (n) {
            return n;
        }
        return this._createChunkNode();
    }

    private _release(n: Node) {
        n.active = false;
        this._pool.push(n);
    }

    /** 例如升级后需立刻按新规则重算 biome 时调用，会在下一帧重刷加载窗 */
    public invalidateStreamingCenter() {
        this._lastCx = NaN;
        this._lastCy = NaN;
    }
}
