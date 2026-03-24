import { _decorator, Component } from 'cc';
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

    protected onEnable(): void {
        
    }

    protected onDisable(): void {
         
    }

    start() {

    }

    update(deltaTime: number) {
        if(this.isMoveing) {
            Util.moveNode(this.node, this.moveDirection, this.speed);

            this.speed -= this.resist;
            // 武器卸载 飞行速度小于等于0
            if(this.speed <= 0) {
                // this.node.destroy();
                PoolManager.instance.put(this.node); 
            }
        }
    }
}


