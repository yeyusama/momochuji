import { _decorator, Component, Node, Vec2, Vec3, v2, UITransform, Camera, v3, input, Input, EventTouch, view, UIOpacity, tween } from 'cc';
import { BattlePause } from './BattlePause.ts';
const { ccclass, property } = _decorator;

@ccclass('Joystick')
export class Joystick extends Component {
  // 摇杆手柄（stick）是背景节点的子节点
  @property(Node)
  private stick: Node = null!;

  // 输出给外部使用的方向向量（单位向量，未触摸时为 0,0）
  public dir: Vec2 = v2(0, 0);

  // 摇杆背景自身的 UITransform（用于坐标转换）
  private nodeTransform: UITransform = null!;

  // 摇杆背景的父节点（通常是 Canvas）的 UITransform（用于坐标转换）
  private parentTransform: UITransform | null = null;

  // 最大半径（像素），手柄离开背景中心的最大距离
  @property
  private maxR: number = 100;

  // UI 摄像机（必须在属性面板里指向你的 UI Camera）
  @property(Camera)
  private uiCamera: Camera = null!;

  // 初始位置（编辑器里放好的默认位置），触摸结束会回到这里
  private originPos: Vec3 = new Vec3();

  // 当前激活时摇杆中心在父节点坐标系下的位置
  private centerPos: Vec3 = new Vec3();

  // 当前是否处于激活（有有效触摸）
  private active = false;

  // 记录触摸 id，保证多指触摸时只处理当前摇杆对应的那根手指
  private touchId: number | null = null;

  // ✅ 用于控制透明度的组件（实现渐隐/渐显）
  private opacity: UIOpacity = null!;

  listener: Function;
  target: any;

  onLoad() {
    // 获取 transform
    this.nodeTransform = this.node.getComponent(UITransform)!;
    if (this.node.parent) {
      this.parentTransform = this.node.parent.getComponent(UITransform) || null;
    }

    // 记录起始位置（在编辑器中设置好的位置）
    this.originPos = this.node.position.clone();
    this.centerPos = this.originPos.clone();

    // ✅ 添加 UIOpacity 控制节点透明度（初始为完全透明）
    this.opacity = this.node.getComponent(UIOpacity) || this.node.addComponent(UIOpacity);
    this.opacity.opacity = 0;

    // 全局监听触摸事件
    input.on(Input.EventType.TOUCH_START, this.onTouchStart, this);
    input.on(Input.EventType.TOUCH_MOVE, this.onTouchMove, this);
    input.on(Input.EventType.TOUCH_END, this.onTouchEnd, this);
    input.on(Input.EventType.TOUCH_CANCEL, this.onTouchEnd, this);
  }

  onDestroy() {
    input.off(Input.EventType.TOUCH_START, this.onTouchStart, this);
    input.off(Input.EventType.TOUCH_MOVE, this.onTouchMove, this);
    input.off(Input.EventType.TOUCH_END, this.onTouchEnd, this);
    input.off(Input.EventType.TOUCH_CANCEL, this.onTouchEnd, this);
  }

  /**
   * 全局触摸开始处理
   * 1) 只在屏幕下方 2/3 区域激活（更宽的范围）
   * 2) 把摇杆背景移动到触摸点
   * 3) 淡入显示摇杆
   */
  private onTouchStart(e: EventTouch) {
    if (BattlePause.isPaused) return;
    const id = e.getID();
    const screenPos = e.getLocation();
    const winSize = view.getVisibleSize();

    // ✅ 扩大判定区域：屏幕下方 2/3 区域有效
    if (screenPos.y > winSize.height * (3 / 3)) {
      return;
    }

    // 如果摇杆已经在激活状态，则忽略新的触摸
    if (this.active) return;

    this.touchId = id;
    this.active = true;

    // 屏幕坐标 -> world 坐标
    const worldPos = this.uiCamera.screenToWorld(v3(screenPos.x, screenPos.y, 0));

    // world -> 父节点局部坐标
    if (!this.parentTransform) {
      const nodeLocal = this.nodeTransform.convertToNodeSpaceAR(worldPos);
      this.node.setPosition(nodeLocal);
      this.centerPos = nodeLocal.clone();
    } else {
      const parentLocal = this.parentTransform.convertToNodeSpaceAR(worldPos);
      this.node.setPosition(parentLocal);
      this.centerPos = parentLocal.clone();
    }

    // 手柄居中
    this.stick.setPosition(0, 0, 0);
    this.dir.set(0, 0);

    // ✅ 淡入动画（0.2 秒显示出来）
    tween(this.opacity).to(0.2, { opacity: 255 }).start();
  }

  /**
   * 触摸移动：以摇杆背景为中心计算偏移
   */
  private onTouchMove(e: EventTouch) {
    if (BattlePause.isPaused) return;
    if (!this.active) return;
    if (this.touchId !== e.getID()) return;

    const screenPos = e.getLocation();
    const worldPos = this.uiCamera.screenToWorld(v3(screenPos.x, screenPos.y, 0));

    // 转换为摇杆节点的局部坐标（触摸点相对于中心的偏移）
    const localPos = this.nodeTransform.convertToNodeSpaceAR(worldPos);

    let dx = localPos.x;
    let dy = localPos.y;
    const len = Math.hypot(dx, dy);

    if (len <= 0.0001) {
      // 零向量保护
      this.dir.set(0, 0);
      this.stick.setPosition(0, 0, 0);
      return;
    }

    // 限制半径
    let clampedX = dx;
    let clampedY = dy;
    let usedLen = len;
    if (len > this.maxR) {
      const scale = this.maxR / len;
      clampedX = dx * scale;
      clampedY = dy * scale;
      usedLen = this.maxR;
    }

    // 归一化方向
    this.dir.x = clampedX / usedLen;
    this.dir.y = clampedY / usedLen;

    // 移动手柄
    this.stick.setPosition(new Vec3(clampedX, clampedY, 0));

    // 计算角度（弧度制，atan2 的结果范围 -PI~PI）
    const radian = Math.atan2(this.dir.y, this.dir.x);

    // 通知外部监听者
    if (this.listener) {
      this.listener.call(this.target, radian);
    }
  }

  /**
   * 触摸结束 / 取消：
   * 1) 清理状态
   * 2) 摇杆回到初始位置
   * 3) 手柄归中
   * 4) 淡出动画（但不隐藏，保持初始位置可见）
   */
  private onTouchEnd(e: EventTouch) {
    if (BattlePause.isPaused) return;
    if (!this.active) return;
    if (this.touchId !== null && this.touchId !== e.getID()) return;

    this.touchId = null;
    this.active = false;
    this.dir.set(0, 0);

    // ✅ 回到初始位置（保持可见）
    this.node.setPosition(this.originPos);
    this.stick.setPosition(0, 0, 0);
    this.centerPos = this.originPos.clone();

    // ✅ 通知外部：角度清零（代表停止移动）
    if (this.listener) {
      this.listener.call(this.target, 0);
    }  
    
    // ✅ 淡出动画（透明度变低，但摇杆仍在原位，不隐藏）
    tween(this.opacity).to(0.2, { opacity: 100 }).start();
  } 

  onTouchEvent(listener: Function, target?: any) {
    this.listener = listener
    this.target = target
  }

  /** 打开暂停菜单时强制复位，避免摇杆停在按下状态 */
  resetForPause(): void {
    if (!this.active) {
      this.dir.set(0, 0);
      if (this.listener) this.listener.call(this.target, 0);
      return;
    }
    this.touchId = null;
    this.active = false;
    this.dir.set(0, 0);
    this.node.setPosition(this.originPos);
    this.stick.setPosition(0, 0, 0);
    this.centerPos = this.originPos.clone();
    if (this.listener) {
      this.listener.call(this.target, 0);
    }
    tween(this.opacity).to(0.2, { opacity: 100 }).start();
  }
}
