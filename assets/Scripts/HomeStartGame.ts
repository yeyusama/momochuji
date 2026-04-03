import { _decorator, Button, Component, Node, director } from 'cc';

const { ccclass } = _decorator;

/** 挂在「开始游戏」按钮节点上：点击进入战斗场景 */
@ccclass('HomeStartGame')
export class HomeStartGame extends Component {
    onEnable() {
        const btn = this.getComponent(Button);
        if (btn) {
            btn.node.on(Button.EventType.CLICK, this._onStart, this);
        }
        this.node.on(Node.EventType.TOUCH_END, this._onStart, this);
        this.node.on(Node.EventType.MOUSE_UP, this._onStart, this);
    }

    onDisable() {
        const btn = this.getComponent(Button);
        if (btn) {
            btn.node.off(Button.EventType.CLICK, this._onStart, this);
        }
        this.node.off(Node.EventType.TOUCH_END, this._onStart, this);
        this.node.off(Node.EventType.MOUSE_UP, this._onStart, this);
    }

    private _onStart() {
        console.log('[HomeStartGame] clicked');
        director.loadScene('battle');
    }
}
