import { _decorator, Component, Sprite, SpriteFrame } from 'cc';
import { PlayerConfig } from './Config/PlayerConfig.ts';

const { ccclass, property } = _decorator;

/** 仅循环播放序列帧（如 stand0–stand2），用于主菜单等无战斗场景 */
@ccclass('SpriteStandLoop')
export class SpriteStandLoop extends Component {
    @property([SpriteFrame])
    frames: SpriteFrame[] = [];

    @property
    frameRate: number = PlayerConfig.standFrameRate;

    private sprite: Sprite | null = null;
    private frameIndex = 0;
    private frameTimer = 0;

    start() {
        this.sprite = this.getComponent(Sprite);
        if (this.frames.length > 0 && this.sprite) {
            this.sprite.spriteFrame = this.frames[0];
        }
    }

    update(dt: number) {
        if (!this.sprite || this.frames.length === 0) return;
        this.frameTimer += dt;
        if (this.frameTimer < 1 / this.frameRate) return;
        this.frameTimer = 0;
        this.frameIndex = (this.frameIndex + 1) % this.frames.length;
        this.sprite.spriteFrame = this.frames[this.frameIndex];
    }
}
