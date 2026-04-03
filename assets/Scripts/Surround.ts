import { _decorator, Component, Node, Prefab } from 'cc';
import { BattleContext } from './BattleContext.ts';
import { PoolManager } from './PoolManager.ts';
import { WeaponConfig } from './Config/WeaponConfig.ts';
import { PlayerConfig } from './Config/PlayerConfig.ts';
import { Sword } from './Sword.ts';
import { Player } from './Player.ts';
import { BattlePause } from './BattlePause.ts';

const { ccclass, property } = _decorator;

@ccclass('Surround')
export class Surround extends Component {

    @property
    angleSpeed: number = WeaponConfig.surround.orbit.angleSpeed;
  
    isMoveing: boolean = true;

    @property
    radius: number = WeaponConfig.surround.orbit.radius;

    @property(Prefab)
    swordPrefab: Prefab = null;

    @property
    swordCount: number = WeaponConfig.surround.orbit.swordCount;

    // 当前累积的旋转角度
    private currentAngle: number = 0;

    protected onEnable(): void {
        this.currentAngle = 0;
        // 创建剑
        this.createSwords();
    }

    protected onDisable(): void {
        // 清理所有剑
        this.clearSwords();
    }

    start() {
        // 确保剑已创建
        this.createSwords();
    }

    update(deltaTime: number) {
        if (BattlePause.isPaused) return;
        if (!this.isMoveing) {
            return;
        }

        // 更新位置到玩家
        if (BattleContext.ndPlayer) {
            this.node.setWorldPosition(BattleContext.ndPlayer.worldPosition);
        }

        // 累积旋转角度
        this.currentAngle += this.angleSpeed * deltaTime;
        
        // 确保角度在0-360度之间
        if (this.currentAngle >= 360) {
            this.currentAngle -= 360;
        }

        // 设置整个 Surround 节点的旋转角度
        this.node.angle = this.currentAngle;
    }

    // 创建所有剑
    private createSwords() {
        // 先清理现有的剑
        this.clearSwords();
        
        // 根据剑的数量计算角度分布
        const angles = this.calculateAngles(this.swordCount);
        
        for (let i = 0; i < this.swordCount; i++) {
            this.createSword(angles[i], i);
        }
    }

    // 创建单把剑
    private createSword(angle: number, index: number): void {
        if (!this.swordPrefab) {
            console.error('Sword prefab is not assigned!');
            return;
        }

        // 使用对象池获取剑实例
        const sword = PoolManager.instance.get(this.swordPrefab);
        if (!sword) {
            console.error('Failed to instantiate sword!');
            return;
        }

        sword.parent = this.node;
        sword.name = `Sword_${index}`;

        // 关键：对象池复用时，确保每次取出都刷新攻击力（基于玩家 ap * 倍率）
        const swordComp = sword.getComponent(Sword);
        if (swordComp) {
            const ap = BattleContext.ndPlayer?.getComponent(Player)?.ap ?? PlayerConfig.ap;
            swordComp.attack = ap * WeaponConfig.sword.damage.attackMultiplier;
        }
        
        // 将角度转换为弧度
        const radian = angle * Math.PI / 180;
        
        // 计算剑的位置（圆形轨迹）
        const x = Math.cos(radian) * this.radius;
        const y = Math.sin(radian) * this.radius;
        
        // 设置剑的位置
        sword.setPosition(x, y, 0);
        
        // 设置剑的自身角度，使其指向圆的切线方向
        sword.angle = angle + 90;
    }

    // 清理所有剑
    private clearSwords(): void {
        // 将所有剑放回对象池
        for (let i = this.node.children.length - 1; i >= 0; i--) {
            const sword = this.node.children[i];
            if (sword.name.startsWith('Sword_')) {
                PoolManager.instance.put(sword);
            }
        }
    }

    // 根据剑的数量计算角度分布
    private calculateAngles(count: number): number[] {
        const angles: number[] = [];
        
        // 基础角度间隔
        const angleStep = 360 / count;
        
        // 对于不同数量的剑，使用不同的起始角度来优化视觉效果
        let startAngle = 0;
        
        // 特殊处理常见数量，使其看起来更对称美观
        switch(count) {
            case 4:
                // 4把剑：45, 135, 225, 315
                startAngle = 45;
                break;
            case 6:
                // 6把剑：0, 60, 120, 180, 240, 300
                startAngle = 0;
                break;
            case 8:
                // 8把剑：0, 45, 90, 135, 180, 225, 270, 315
                startAngle = 0;
                break;
            default:
                // 其他数量：均匀分布
                startAngle = 0;
                break;
        }
        
        // 生成角度数组
        for (let i = 0; i < count; i++) {
            angles.push((startAngle + i * angleStep) % 360);
        }
        
        return angles;
    }

    // 公共方法：动态改变剑的数量
    public setSwordCount(count: number): void {
        this.swordCount = count;
        this.createSwords();
    }

    // 公共方法：动态改变旋转速度
    public setRotationSpeed(speed: number): void {
        this.angleSpeed = speed;
    }

    // 公共方法：动态改变旋转半径
    public setRadius(radius: number): void {
        this.radius = radius;
        // 重新创建剑以更新位置
        this.createSwords();
    }
}