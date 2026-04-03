import { _decorator, Component, Vec3, v3 } from 'cc';
import { BattleContext } from './BattleContext.ts';
import { BattlePause } from './BattlePause.ts';
const { ccclass, property } = _decorator;

@ccclass('Camera')
export class Camera extends Component {
    private shakeTimer: number = 0;
    private shakeDuration: number = 0;
    private shakeStrength: number = 0;
    private shakeOffset: Vec3 = v3(0, 0, 0);

    public playShake(duration: number, strength: number) {
        this.shakeDuration = Math.max(this.shakeDuration, duration);
        this.shakeTimer = this.shakeDuration;
        this.shakeStrength = Math.max(this.shakeStrength, strength);
    }

    start() {

    }

    update(deltaTime: number) {
        if (BattlePause.isPaused) return;
        if(!BattleContext.ndPlayer || !BattleContext.ndPlayer.isValid) {
            return
        }

        if (this.shakeTimer > 0) {
            this.shakeTimer -= deltaTime;
            const t = Math.max(0, this.shakeTimer / this.shakeDuration);
            const currentStrength = this.shakeStrength * t;
            this.shakeOffset.set(
                (Math.random() * 2 - 1) * currentStrength,
                (Math.random() * 2 - 1) * currentStrength,
                0
            );
            if (this.shakeTimer <= 0) {
                this.shakeDuration = 0;
                this.shakeStrength = 0;
                this.shakeOffset.set(0, 0, 0);
            }
        }

        this.node.setWorldPosition(
            BattleContext.ndPlayer.worldPosition.x + this.shakeOffset.x,
            BattleContext.ndPlayer.worldPosition.y + this.shakeOffset.y,
            BattleContext.ndPlayer.worldPosition.z
        );
    }
}


