import { _decorator, Component } from 'cc';
import { BattleContext } from './BattleContext.ts';
import { Player } from './Player.ts';
import { WeaponConfig } from './Config/WeaponConfig.ts';
import { PlayerConfig } from './Config/PlayerConfig.ts';
const { ccclass, property } = _decorator;

@ccclass('Sword')
export class Sword extends Component {
    attack: number = PlayerConfig.ap * WeaponConfig.sword.damage.attackMultiplier;

    protected onEnable(): void {
        // 对象池复用时，确保攻击力始终按“玩家ap * 倍率”刷新
        const ap = BattleContext.ndPlayer?.getComponent(Player)?.ap ?? PlayerConfig.ap;
        this.attack = ap * WeaponConfig.sword.damage.attackMultiplier;
    }
    
    start() {

    }

    update(deltaTime: number) {
        
    }
}


