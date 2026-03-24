// 节点缓存池

import { instantiate, Node, NodePool, Prefab } from "cc";

export class PoolManager {
  private static _instance: PoolManager;
  
  static get instance() {
    if(!this._instance) {
      this._instance = new PoolManager();
    }
    return this._instance;
  };

  private _nodePools: Record<string, NodePool> = {};


  put(obj: Node) {
    if(!obj) {
      return
    }

    const key = obj.name;

    let pool = this._nodePools[key];

    if(!pool) {
      pool = new NodePool();
      this._nodePools[key] = pool;
    }
    pool.put(obj);
  }

  get(pf: Prefab) {
    if(!pf) {
      return
    }

    const key = pf.name;
    let target: Node;

    let pool = this._nodePools[key];
    if (!pool) {
      target = instantiate(pf);
      pool = new NodePool();
      this._nodePools[key] = pool;
    }else {
      if(pool.size() > 0 ) {
        target = pool.get();
        if (target.parent) {
          target.removeFromParent();
        }
      }else{
        target = instantiate(pf);
      }
    }
    return target;
  }
}