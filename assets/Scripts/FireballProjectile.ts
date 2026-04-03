import { _decorator, CircleCollider2D, Collider2D, Color, Component, Contact2DType, Graphics, Node, tween, UIOpacity, v3, Vec3 } from 'cc';
import { Constant } from './Constant.ts';
import { BattleContext } from './BattleContext.ts';
import { Util } from './Util.ts';
import { Monster } from './JuniorMonster.ts';
import { BattlePause } from './BattlePause.ts';
import { WeaponConfig } from './Config/WeaponConfig.ts';
import { PlayerConfig } from './Config/PlayerConfig.ts';

const { ccclass, property } = _decorator;

@ccclass('FireballProjectile')
export class FireballProjectile extends Component {
  @property
  speed: number = WeaponConfig.fireball.projectile.speed;

  @property
  radius: number = WeaponConfig.fireball.projectile.radius;

  @property
  lifetime: number = WeaponConfig.fireball.projectile.lifetime;

  attack: number = PlayerConfig.ap * WeaponConfig.fireball.damage.attackMultiplier;
  moveDirection: number = 0;

  private _life: number = 0;
  private _gfx: Graphics | null = null;
  private _trailT: number = 0;

  onLoad() {
    // 纯代码外观：用 Graphics 画一个“火球”
    this._gfx = this.getComponent(Graphics) || this.node.addComponent(Graphics);
    this.redraw();

    // 碰撞体：纯代码添加 CircleCollider2D
    const col = this.getComponent(CircleCollider2D) || this.node.addComponent(CircleCollider2D);
    col.radius = this.radius;
    (col as unknown as Collider2D).group = Constant.ColliderGroup.PLAYER_WEAPON;
    (col as unknown as Collider2D).tag = Constant.WeaponTag.FIREBALL;
    col.sensor = true; // 只触发，不产生物理推开
    col.apply();
  }

  onEnable() {
    this._life = 0;
    this._trailT = 0;
    const collider = this.node.getComponent(Collider2D);
    collider?.on(Contact2DType.BEGIN_CONTACT, this.onBeginContact, this);
  }

  onDisable() {
    const collider = this.node.getComponent(Collider2D);
    collider?.off(Contact2DType.BEGIN_CONTACT, this.onBeginContact, this);
  }

  init(worldPos: Vec3, radian: number, attack = 10) {
    this.attack = attack;
    this.moveDirection = radian;
    this.node.setWorldPosition(worldPos);
    this.node.angle = (radian * 180) / Math.PI;
    this._life = 0;
    this._trailT = 0;
  }

  update(dt: number) {
    if (BattlePause.isPaused) return;
    this._life += dt;
    if (this._life >= this.lifetime) {
      this.despawn();
      return;
    }
    Util.moveNode(this.node, this.moveDirection, this.speed * dt);

    // 轻微脉冲，让火球“更活”
    const pulse = 1 + Math.sin(this._life * 18) * 0.08;
    this.node.setScale(pulse, pulse, 1);

    // 拖尾火花（纯代码小粒子）
    this._trailT += dt;
    if (this._trailT >= 0.04) {
      this._trailT = 0;
      this.spawnTrail();
    }
  }

  private onBeginContact(self: Collider2D, other: Collider2D) {
    if (other.group !== Constant.ColliderGroup.MONSTER) return;

    // 命中点：用怪物位置做爆炸点（稳定）
    const hitPos = other.node.worldPosition.clone();

    // 伤害：直接调用怪物 hurt（避免依赖 Monster 的 switch 扩展也能生效）
    const monster = other.node.getComponent(Monster);
    monster?.hurt(this.attack);

    Util.showText(`${this.attack}`, hitPos, BattleContext.ndTextParent);
    this.playExplosion(hitPos);
    this.despawn();
  }

  private despawn() {
    // 纯代码创建的节点，直接销毁即可（不走 prefab 对象池）
    if (this.node && this.node.isValid) {
      this.node.destroy();
    }
  }

  private redraw() {
    if (!this._gfx) return;
    const g = this._gfx;
    g.clear();

    // 外圈（偏橙红）
    g.fillColor = new Color(255, 90, 0, 255);
    g.circle(0, 0, this.radius);
    g.fill();

    // 内核（偏黄）
    g.fillColor = new Color(255, 220, 80, 255);
    g.circle(-this.radius * 0.2, this.radius * 0.2, this.radius * 0.55);
    g.fill();
  }

  private spawnTrail() {
    const parent = BattleContext.ndWeapon || this.node.scene;
    if (!parent) return;

    // 在火球后方生成一点火花
    const back = v3(
      this.node.worldPosition.x - Math.cos(this.moveDirection) * (this.radius * 0.8),
      this.node.worldPosition.y - Math.sin(this.moveDirection) * (this.radius * 0.8),
      this.node.worldPosition.z
    );

    const t = new Node('FireballTrail');
    parent.addChild(t);
    t.layer = this.node.layer;
    t.setWorldPosition(back);

    const op = t.addComponent(UIOpacity);
    op.opacity = 200;

    const g = t.addComponent(Graphics);
    const r = 1.5 + Math.random() * 2.5;
    g.fillColor = Math.random() < 0.35 ? new Color(255, 60, 0, 255) : new Color(255, 200, 80, 255);
    g.circle(0, 0, r);
    g.fill();

    const drift = v3(
      back.x + (Math.random() - 0.5) * 10,
      back.y + (Math.random() - 0.5) * 10,
      back.z
    );

    tween(t)
      .to(0.18, { worldPosition: drift, scale: v3(0.2, 0.2, 1) }, { easing: 'quadOut' })
      .call(() => (op.opacity = 0))
      .delay(0.02)
      .call(() => t.destroy())
      .start();
  }

  private playExplosion(worldPos: Vec3) {
    const parent = BattleContext.ndWeapon || this.node.scene;
    if (!parent) return;

    // 中心闪光
    const flash = new Node('FireballFlash');
    parent.addChild(flash);
    flash.layer = this.node.layer;
    flash.setWorldPosition(worldPos);
    const flashOpacity = flash.addComponent(UIOpacity);
    flashOpacity.opacity = 220;
    const fg = flash.addComponent(Graphics);
    fg.fillColor = new Color(255, 230, 120, 255);
    fg.circle(0, 0, 12);
    fg.fill();

    tween(flash)
      .to(0.10, { scale: v3(3.6, 3.6, 1) })
      .call(() => (flashOpacity.opacity = 30))
      .to(0.06, { scale: v3(4.2, 4.2, 1) })
      .call(() => (flashOpacity.opacity = 0))
      .delay(0.02)
      .call(() => flash.destroy())
      .start();

    // “粒子”：多个小点随机飞散 + 淡出（纯代码实现）
    const count = 22;
    for (let i = 0; i < count; i++) {
      const p = new Node(`FireballParticle_${i}`);
      parent.addChild(p);
      p.layer = this.node.layer;
      p.setWorldPosition(worldPos);

      const op = p.addComponent(UIOpacity);
      op.opacity = 255;

      const pg = p.addComponent(Graphics);
      const r = 1.5 + Math.random() * 4.2;
      pg.fillColor =
        i % 4 === 0 ? new Color(255, 40, 0, 255) :
        i % 2 === 0 ? new Color(255, 140, 20, 255) :
        new Color(255, 220, 110, 255);
      pg.circle(0, 0, r);
      pg.fill();

      const ang = Math.random() * Math.PI * 2;
      const dist = 55 + Math.random() * 80;
      const dst = v3(
        worldPos.x + Math.cos(ang) * dist,
        worldPos.y + Math.sin(ang) * dist,
        worldPos.z
      );

      const dur = 0.20 + Math.random() * 0.16;
      tween(p)
        .to(dur, { worldPosition: dst, scale: v3(0.3, 0.3, 1) }, { easing: 'quadOut' })
        .call(() => (op.opacity = 0))
        .delay(0.02)
        .call(() => p.destroy())
        .start();
    }
  }
}

