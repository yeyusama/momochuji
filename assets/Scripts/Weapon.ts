import { _decorator, Component } from 'cc';
import { BattlePause } from './BattlePause.ts';
import { Util } from './Util.ts';
import { PoolManager } from './PoolManager.ts';
import { WeaponConfig } from './Config/WeaponConfig.ts';
import { PlayerConfig } from './Config/PlayerConfig.ts';
const { ccclass, property } = _decorator;

@ccclass('Weapon')
export class Weapon extends Component {

    attack: number = PlayerConfig.ap * WeaponConfig.arrow.damage.attackMultiplier;
    speed: number = WeaponConfig.arrow.motion.speed;
    isMoveing: boolean = true;
    moveDirection: number = 0;

    resist: number = WeaponConfig.arrow.motion.resist;

    /** 已命中并回收，避免同一帧多次碰撞重复入池 */
    private _spent = false;

    protected onEnable(): void {
        this._spent = false;
    }

    protected onDisable(): void {
         
    }

    start() {

    }

    update(deltaTime: number) {
        if (BattlePause.isPaused) return;
        if(this.isMoveing) {
            Util.moveNode(this.node, this.moveDirection, this.speed);

            this.speed -= this.resist;
            // 武器卸载 飞行速度小于等于0
            if(this.speed <= 0) {
                PoolManager.instance.put(this.node);
            }
        }
    }

    /** 命中敌人后立刻停止飞行并回收到对象池（非穿透） */
    recycleAfterHit(): void {
        if (this._spent || !this.node?.isValid) return;
        this._spent = true;
        this.isMoveing = false;
        PoolManager.instance.put(this.node);
    }
}


