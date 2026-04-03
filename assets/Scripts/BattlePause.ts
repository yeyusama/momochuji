/** 战斗暂停状态：供摇杆、玩家、怪物等逻辑统一判断 */
export class BattlePause {
    private static _paused = false;

    static get isPaused(): boolean {
        return this._paused;
    }

    static setPaused(v: boolean) {
        this._paused = v;
    }
}
