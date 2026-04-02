import { _decorator, Component, Layers } from 'cc';
import { WorldChunkManager } from './WorldChunkManager.ts';

const { ccclass, property } = _decorator;

/**
 * 挂在 Canvas 上：确保存在 WorldChunkManager 并默认开启无限地图流式加载。
 * 单张大地图节点请命名为 `map`（与 battle 场景一致），流式开启后会隐藏。
 */
@ccclass('InfiniteWorldBootstrap')
export class InfiniteWorldBootstrap extends Component {
    @property
    enableStreaming = true;

    protected onLoad(): void {
        this.node.layer = Layers.Enum.UI_2D;
        let mgr = this.getComponent(WorldChunkManager);
        if (!mgr) {
            mgr = this.addComponent(WorldChunkManager);
        }
        mgr.enableStreaming = this.enableStreaming;
    }
}
