import { _decorator, Button, Component, Node, PhysicsSystem2D, director } from 'cc';
import { BattlePause } from './BattlePause.ts';
import { Joystick } from './Joystick.ts';

const { ccclass, property } = _decorator;

@ccclass('BattlePauseMenu')
export class BattlePauseMenu extends Component {
    @property(Button)
    settingsButton: Button | null = null;

    @property(Node)
    popup: Node | null = null;

    @property(Button)
    backToGameButton: Button | null = null;

    @property(Button)
    quitButton: Button | null = null;

    private paused = false;
    private _joystick: Joystick | null = null;

    onLoad() {
        if (this.popup) {
            this.popup.active = false;
        }
        const canvas = this.node.scene?.getChildByName('Canvas');
        this._joystick = canvas?.getComponentInChildren(Joystick) ?? null;
    }

    onEnable() {
        this.settingsButton?.node.on(Button.EventType.CLICK, this.openMenu, this);
        this.backToGameButton?.node.on(Button.EventType.CLICK, this.resumeGame, this);
        this.quitButton?.node.on(Button.EventType.CLICK, this.quitToHome, this);
    }

    onDisable() {
        this.settingsButton?.node.off(Button.EventType.CLICK, this.openMenu, this);
        this.backToGameButton?.node.off(Button.EventType.CLICK, this.resumeGame, this);
        this.quitButton?.node.off(Button.EventType.CLICK, this.quitToHome, this);
    }

    openMenu() {
        if (this.paused) return;
        this._joystick?.resetForPause();
        this.paused = true;
        BattlePause.setPaused(true);
        if (this.popup) {
            this.popup.active = true;
        }
        director.getScheduler().setTimeScale(0);
        if (PhysicsSystem2D.instance) {
            PhysicsSystem2D.instance.enable = false;
        }
    }

    resumeGame() {
        if (!this.paused) return;
        director.getScheduler().setTimeScale(1);
        if (PhysicsSystem2D.instance) {
            PhysicsSystem2D.instance.enable = true;
        }
        BattlePause.setPaused(false);
        if (this.popup) {
            this.popup.active = false;
        }
        this.paused = false;
    }

    quitToHome() {
        director.getScheduler().setTimeScale(1);
        if (PhysicsSystem2D.instance) {
            PhysicsSystem2D.instance.enable = true;
        }
        BattlePause.setPaused(false);
        this.paused = false;
        director.loadScene('Home');
    }
}
