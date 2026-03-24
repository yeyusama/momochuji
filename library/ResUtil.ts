import { _decorator, Component, error, JsonAsset, Node, Prefab, resources, SpriteFrame, TextAsset } from 'cc';
const { ccclass, property } = _decorator;
/**
 * 资源加载
 */
@ccclass('ResUtil')
export class ResUtil {
    static loadRes(url: string, callback: Function) {
        resources.load(url, (err: Error, res: any) => {
            if(err) {
                error(err.message);
                callback && callback(res, err)
                return
            }
            callback && callback(res, null)
        });
    }

    static loadPrefab(url: string): Promise<any> {
        return new Promise((resolve, reject) => {
            this.loadRes(url, (res: any, err: Error) => {
                if(err) {
                    reject();
                }else {
                    let pf:Prefab = res;
                    resolve(res as Prefab);
                }

            })
        });
    }

    static loadJson(url: string): Promise<any> {
        return new Promise((resolve, reject) => {
            this.loadRes(url, (res: any, err: Error) => {
                if(err) {
                    reject();
                }else {
                    let pf:Prefab = res;
                    resolve(res as JsonAsset);
                }

            })
        });
    }

    static loadText(url: string): Promise<any> {
        return new Promise((resolve, reject) => {
            this.loadRes(url, (res: any, err: Error) => {
                if(err) {
                    reject();
                }else {
                    let pf:Prefab = res;
                    resolve(res as TextAsset);
                }

            })
        });
    }

    static loadSpriteFrame(url: string): Promise<any> {
        return new Promise((resolve, reject) => {
            this.loadRes(url, (res: any, err: Error) => {
                if(err) {
                    reject();
                }else {
                    let pf:Prefab = res;
                    resolve(res as SpriteFrame);
                }

            })
        });
    }
}



