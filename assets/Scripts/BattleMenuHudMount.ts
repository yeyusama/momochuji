import { _decorator, Camera, Canvas, Component, Node, UITransform, view } from 'cc';

const { ccclass, property } = _decorator;

/**
 * 挂在 battle 的 **Canvas** 节点上（不要挂在 MenuCamera 节点上）。
 * 运行时创建与主 Canvas **同级**的 MenuHUD（独立 Canvas + MenuCamera），
 * 与摇杆一样走 MenuCamera，界面不随游戏 Camera / 地图移动。
 */
@ccclass('BattleMenuHudMount')
export class BattleMenuHudMount extends Component {
    @property(Camera)
    menuCamera: Camera | null = null;

    @property(Node)
    settingsNode: Node | null = null;

    @property(Node)
    pausePopupNode: Node | null = null;

    onLoad() {
        if (!this.menuCamera || !this.settingsNode?.isValid || !this.pausePopupNode?.isValid) {
            return;
        }

        const parent = this.node.parent;
        if (!parent) {
            return;
        }

        const hud = new Node('MenuHUD');
        hud.layer = this.node.layer;
        hud.parent = parent;
        hud.setSiblingIndex(parent.children.length - 1);

        // 与主 Canvas 同级并对齐变换，避免作为 Canvas 子节点时随游戏相机一起“飘”
        hud.setPosition(this.node.position);
        hud.setRotation(this.node.rotation);
        hud.setScale(this.node.scale);

        const ut = hud.addComponent(UITransform);
        const vs = view.getVisibleSize();
        ut.setContentSize(vs.width, vs.height);
        ut.setAnchorPoint(0.5, 0.5);

        const canvas = hud.addComponent(Canvas);
        canvas.cameraComponent = this.menuCamera;
        canvas.alignCanvasWithScreen = true;

        this.settingsNode.setParent(hud);
        this.pausePopupNode.setParent(hud);
    }
}
