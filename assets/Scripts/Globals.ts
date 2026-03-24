import { _decorator, Component, director, Node, Prefab } from 'cc';
import { Constant } from './Constant.ts';
import { ResUtil } from '../../library/ResUtil.ts';
import { BattleContext } from './BattleContext.ts';
import { PoolManager } from './PoolManager.ts';
const { ccclass, property } = _decorator;

/**
 * 资源加载
 */
@ccclass('Globals')
export class Globals extends Component {

    static prefabs: Record<string, Prefab> = {};
    private static _initPromise: Promise<any[]> | null = null;

    // 配置 数据 等等...

    protected onLoad(): void {
        director.addPersistRootNode(this.node);
    }

    start() { 
    }

    update(deltaTime: number) {
        
    }

    static init () {
        // 避免多次初始化（微信/浏览器/编辑器的时序不一样）
        if (this._initPromise) return this._initPromise;

        // 加载预制体列表
        const keys = Object.keys(Constant.PrefabUrl);
        const promises: Promise<any>[] = []

        keys.forEach(key => {
            const url = Constant.PrefabUrl[key];
            const p = ResUtil.loadPrefab(url).then((pf: Prefab) => {
                Globals.prefabs[url] = pf;
            })
            promises.push(p);
        });

        this._initPromise = Promise.all(promises);
        return this._initPromise;
    }

    static getNode(name: string, parent: Node) {
        const pf = this.prefabs[name];
        if (!pf) {
            throw new Error(`[Globals.getNode] prefab not loaded: "${name}". Did you call Globals.init() before using it?`);
        }
        const node = PoolManager.instance.get(pf);
        if (!node) {
            throw new Error(`[Globals.getNode] failed to get node from pool for prefab: "${name}"`);
        }
        node.active = true;
        node.parent = parent;
        return node;
    }

    static putNode(node: Node) {
        if (!node) return;
        node.removeFromParent();
        node.active = false;
        PoolManager.instance.put(node);
    }
}


 