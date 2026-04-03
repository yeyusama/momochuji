import { _decorator, bits, Collider2D, Color, Component, Contact2DType, Graphics, Node, Sprite, SpriteFrame, toDegree, tween, Tween, UIOpacity, v3, Vec2, Vec3 } from 'cc';
import { Constant } from './Constant.ts';
import { Util } from './Util.ts';
import { BattleContext } from './BattleContext.ts';
import { Weapon } from './Weapon.ts';
import { PoolManager } from './PoolManager.ts';
import { Surround } from './Surround.ts';
import { Globals } from './Globals.ts';
import { FireballProjectile } from './FireballProjectile.ts';
import { Monster } from './JuniorMonster.ts';
import { Camera as FollowCamera } from './Camera.ts';

import { PlayerConfig } from './Config/PlayerConfig.ts';
import { WeaponConfig } from './Config/WeaponConfig.ts';
import { BattlePause } from './BattlePause.ts';
const { ccclass, property } = _decorator;

@ccclass('Player')
export class Player extends Component {

    @property([SpriteFrame])
    standFrames: SpriteFrame[] = [];   // 站立动画

    @property([SpriteFrame])
    runFrames: SpriteFrame[] = [];     // 移动动画

    @property
    speed: number = PlayerConfig.speed;

    @property
    standFrameRate: number = PlayerConfig.standFrameRate;

    moveDirection: number = 0;
    isMoveing: boolean = false;

    hp: number = PlayerConfig.hp;
    ap: number = PlayerConfig.ap;
    dp: number = PlayerConfig.dp;
    // 攻击方向
    attackDirection: number = 0;

    // 角色左右转向
    private originalScaleX: number = 1;
    private originalScaleY: number = 1;

    private sprite: Sprite | null = null;
    private frameIndex: number = 0;
    private frameTimer: number = 0;
    private currentAnim: 'stand' | 'run' = 'stand';
    private lightningBoltPool: Node[] = [];
    private lightningImpactPool: Node[] = [];
    private isLightningShaking: boolean = false;

    // 碰撞相关
    protected onEnable(): void {
        const collider = this.node.getComponent(Collider2D)
        if(collider) {
            console.log(collider,'collider');
            
            collider.on(Contact2DType.BEGIN_CONTACT, this.onBeginContact, this);
            collider.on(Contact2DType.END_CONTACT, this.onEndContact, this);
        }
    }

    protected onDisable(): void {
        const collider = this.node.getComponent(Collider2D)
        if(collider) {
            collider.off(Contact2DType.BEGIN_CONTACT, this.onBeginContact, this);
            collider.off(Contact2DType.END_CONTACT, this.onEndContact, this);
        }

        this.unscheduleAllCallbacks();
    }


    start() {
        this.sprite = this.getComponent(Sprite);
        this.originalScaleX = this.node.scale.x;
        this.originalScaleY = this.node.scale.y;
        this.playAnim('stand');
        this.prewarmLightningPools();

        // 
        this.schedule(() => {
            if (BattlePause.isPaused) return;
            const nearestNode = this.getNearestMonster();
            if (nearestNode) {
                // radian
                this.attackDirection = Util.getRadian(this.node.worldPosition, nearestNode.worldPosition);
            }
        })
    }

    update(deltaTime: number) {
        if (BattlePause.isPaused) return;

        let dx = 0;
        let dy = 0;


        // 移动逻辑
        if (this.isMoveing) {
            dx = Math.cos(this.moveDirection) * this.speed * deltaTime;
            dy = Math.sin(this.moveDirection) * this.speed * deltaTime;
            this.node.setPosition(
                this.node.position.x + dx,
                this.node.position.y + dy
            );
        }

        // 左右翻转
        if (dx < 0) {
            this.node.setScale(-this.originalScaleX, this.originalScaleY, 1); // 向左
        } else if (dx > 0) {
            this.node.setScale(this.originalScaleX, this.originalScaleY, 1);  // 向右
        }


        // 动画播放
        this.frameTimer += deltaTime;
        const frames = this.currentAnim === 'run' ? this.runFrames : this.standFrames;

        // 计算帧率  这里 speed/50 可以根据需求调节系数，让动画速度和移动匹配
        let frameRate = this.currentAnim === 'stand' ? this.standFrameRate : Math.max(this.speed / 50, 8);

        if (frames.length > 0 && this.frameTimer >= 1 / frameRate) {
            this.frameTimer = 0;
            this.frameIndex = (this.frameIndex + 1) % frames.length;
            if (this.sprite) {
                this.sprite.spriteFrame = frames[this.frameIndex];
            }
        }

        // 动画切换
        if (this.isMoveing && this.currentAnim !== 'run') {
            this.playAnim('run');
        } else if (!this.isMoveing && this.currentAnim !== 'stand') {
            this.playAnim('stand');
        }
    }

    setSpeed(newSpeed: number) {
        this.speed = newSpeed;
    }

    private playAnim(anim: 'stand' | 'run') {
        this.currentAnim = anim;
        this.frameIndex = 0;
        this.frameTimer = 0;

        const frames = anim === 'run' ? this.runFrames : this.standFrames;
        if (this.sprite && frames.length > 0) {
            this.sprite.spriteFrame = frames[0];
        }
    }

    // 自动追踪
    getNearestMonster() {
        const monsters = BattleContext.ndMonsterParent.children;
        
        if (monsters.length === 0) return null;

        let minDistance = Number.MAX_VALUE; // 使用 Number.MAX_VALUE 而不是 bits.INT_MAX
        let target: Node = null;
        
        for (let i = 0; i < monsters.length; i++) {
            const distance = Vec2.distance(monsters[i].worldPosition, this.node.worldPosition);
            if(distance < minDistance) {
                minDistance = distance;
                target = monsters[i];
            }
        }
        return target;
    }

    onBeginContact (selfCollider: Collider2D, otherCollider: Collider2D) {
        // 只在两个碰撞体开始接触时被调用一次
        // console.log('只在两个碰撞体开始接触时被调用一次',otherCollider.node);
        
        if(otherCollider.group === Constant.ColliderGroup.MONSTER) {
            Util.showText(
                `${this.ap}`,
                this.node.worldPosition,
                BattleContext.ndTextParent
            );
        }
    }

    onEndContact (selfCollider: Collider2D, otherCollider: Collider2D) {
        // 只在两个碰撞体结束接触时被调用一次
        // console.log('只在两个碰撞体结束接触时被调用一次');
    }

    startEndlessArrow() {
        const tw = tween(this.node)
        .delay(WeaponConfig.arrow.cast.delay)
        .call(() => {
            if (BattlePause.isPaused) return;
            const ndArrow = Globals.getNode(Constant.PrefabUrl.WEAPON_ARROWHEAAD, BattleContext.ndWeapon);
            ndArrow.worldPosition = this.node.worldPosition;
            
            const wp = ndArrow.getComponent(Weapon);
            
            const nearestMonster = this.getNearestMonster();
            
            if (nearestMonster) {
                wp.moveDirection = Util.getRadian(this.node.worldPosition, nearestMonster.worldPosition);
            } else {
                wp.moveDirection = this.isMoveing ? this.moveDirection : 0;
            }
            
            ndArrow.angle = toDegree(wp.moveDirection);
            
            wp.isMoveing = true;
            wp.speed = WeaponConfig.arrow.motion.speed;
            wp.attack = this.ap * WeaponConfig.arrow.damage.attackMultiplier;
        })
        
        tween(this.node).repeatForever(tw).start();
    }

    startSurroundingSwords() {
        const ndSurround = Globals.getNode(Constant.PrefabUrl.SURROUND, BattleContext.ndWeapon)
        
        if (!ndSurround) {
            console.error('Failed to get Surround from pool!');
            return;
        }
        
        const surroundComp = ndSurround.getComponent(Surround);
        if (!surroundComp) {
            console.error('Surround component not found!');
            return;
        }
        
        const swordPrefab = Globals.prefabs[Constant.PrefabUrl.SWORD]
        if (!swordPrefab) {
            console.error('Sword prefab not found in BattleContext!');
            return;
        }
        
        surroundComp.swordPrefab = swordPrefab;
        surroundComp.swordCount = WeaponConfig.surround.orbit.swordCount;
        surroundComp.isMoveing = true;
        surroundComp.setRotationSpeed(WeaponConfig.surround.orbit.angleSpeed);
        surroundComp.setRadius(WeaponConfig.surround.orbit.radius);
    }

    startFireball() {
        const tw = tween(this.node)
            .delay(WeaponConfig.fireball.cast.delay)
            .call(() => {
                if (BattlePause.isPaused) return;
                const nearestMonster = this.getNearestMonster();
                const baseDir = nearestMonster
                    ? Util.getRadian(this.node.worldPosition, nearestMonster.worldPosition)
                    : (this.isMoveing ? this.moveDirection : 0);

                const spread = WeaponConfig.fireball.cast.spread;
                const dirs = [baseDir, baseDir + spread, baseDir - spread];

                for (let i = 0; i < dirs.length; i++) {
                    const fb = new Node(`Fireball_${i}`);
                    fb.parent = BattleContext.ndWeapon;
                    fb.layer = BattleContext.ndWeapon?.layer ?? fb.layer;
                    fb.setWorldPosition(this.node.worldPosition);

                    const proj = fb.addComponent(FireballProjectile);
                    proj.init(this.node.worldPosition, dirs[i], this.ap * WeaponConfig.fireball.damage.attackMultiplier);
                }
            });

        tween(this.node).repeatForever(tw).start();
    }

    startLightningChain() {
        const tw = tween(this.node)
            .delay(WeaponConfig.lightningChain.cast.delay)
            .call(() => {
                if (BattlePause.isPaused) return;
                this.castLightningChain();
            });

        tween(this.node).repeatForever(tw).start();
    }

    private castLightningChain() {
        const monsters = this.getAliveMonsters();
        if (monsters.length === 0) return;
        const castCount = Math.max(1, WeaponConfig.lightningChain.cast.castCount || 1);
        const usedFirstTargets = new Set<Node>();

        for (let i = 0; i < castCount; i++) {
            const available = monsters.filter((node) => !usedFirstTargets.has(node));
            if (available.length === 0) break;
            const firstTarget = this.getNearestMonsterFrom(available);
            if (!firstTarget) break;
            usedFirstTargets.add(firstTarget);
            this.castSingleLightningChain(monsters, firstTarget);
        }
    }

    private castSingleLightningChain(monsters: Node[], firstTarget: Node) {
        const chainCount = Math.max(1, WeaponConfig.lightningChain.cast.chainCount);
        const maxBounceRange = WeaponConfig.lightningChain.cast.maxBounceRange;
        const targets: Node[] = [firstTarget];
        let pivot = firstTarget;

        while (targets.length < chainCount) {
            const candidates = monsters.filter((node) => {
                if (targets.indexOf(node) !== -1) return false;
                return Vec2.distance(node.worldPosition, pivot.worldPosition) <= maxBounceRange;
            });

            if (candidates.length === 0) break;
            const randomIndex = Math.floor(Math.random() * candidates.length);
            const nextTarget = candidates[randomIndex];
            targets.push(nextTarget);
            pivot = nextTarget;
        }

        const damage = Math.max(1, this.ap * WeaponConfig.lightningChain.damage.attackMultiplier);
        let fromPos = this.node.worldPosition.clone();
        for (let i = 0; i < targets.length; i++) {
            const target = targets[i];
            const toPos = target.worldPosition.clone();
            this.spawnLightningBolt(fromPos, toPos);
            this.applyLightningDamage(target, damage);
            fromPos = toPos;
        }
    }

    private getNearestMonsterFrom(candidates: Node[]): Node | null {
        if (!candidates || candidates.length === 0) return null;
        let minDistance = Number.MAX_VALUE;
        let target: Node | null = null;
        for (let i = 0; i < candidates.length; i++) {
            const distance = Vec2.distance(candidates[i].worldPosition, this.node.worldPosition);
            if (distance < minDistance) {
                minDistance = distance;
                target = candidates[i];
            }
        }
        return target;
    }

    private getAliveMonsters(): Node[] {
        const parent = BattleContext.ndMonsterParent;
        if (!parent) return [];
        return parent.children.filter((node) => {
            if (!node || !node.isValid || !node.activeInHierarchy) return false;
            return !!node.getComponent(Monster);
        });
    }

    private applyLightningDamage(target: Node, damage: number) {
        const monster = target.getComponent(Monster);
        if (!monster) return;
        monster.hurt(damage);
        monster.stun(0.2);
        Util.showText(`${Math.floor(damage)}`, target.worldPosition, BattleContext.ndTextParent);
        this.spawnLightningHitBurst(target.worldPosition);
        this.shakeLightningView();
    }

    private spawnLightningBolt(startWorld: Vec3, endWorld: Vec3) {
        const parent = BattleContext.ndWeapon || this.node.parent;
        if (!parent) return;

        const boltNode = this.acquireLightningBoltNode(parent, startWorld);
        const gfx = boltNode.getComponent(Graphics)!;
        const opacity = boltNode.getComponent(UIOpacity)!;
        opacity.opacity = 235;

        const renderFrame = () => {
            if (!boltNode.isValid) return;
            gfx.clear();
            const points = this.buildLightningPoints(startWorld, endWorld);
            const thicknessMin = WeaponConfig.lightningChain.vfx.thicknessMin;
            const thicknessMax = WeaponConfig.lightningChain.vfx.thicknessMax;
            this.drawLightningStroke(gfx, points, startWorld, thicknessMin, thicknessMax);
            this.drawLightningForks(gfx, points, startWorld, thicknessMin);
            // 去掉圆点粒子，只保留主电弧与分叉
        };

        renderFrame();
        const flickerCount = Math.max(1, WeaponConfig.lightningChain.vfx.flickerCount);
        const flickerInterval = WeaponConfig.lightningChain.vfx.flickerInterval;
        for (let i = 1; i < flickerCount; i++) {
            tween(boltNode)
                .delay(flickerInterval * i)
                .call(renderFrame)
                .start();
        }

        tween(boltNode)
            .delay(WeaponConfig.lightningChain.vfx.lineLife)
            .call(() => {
                if (boltNode.isValid) {
                    Tween.stopAllByTarget(boltNode);
                    this.releaseLightningBoltNode(boltNode);
                }
            })
            .start();
    }

    private buildLightningPoints(startWorld: Vec3, endWorld: Vec3): Vec3[] {
        const points: Vec3[] = [];
        const segmentCount = 14;

        const dirX = endWorld.x - startWorld.x;
        const dirY = endWorld.y - startWorld.y;
        const length = Math.sqrt(dirX * dirX + dirY * dirY);
        const nx = length > 0.001 ? -dirY / length : 0;
        const ny = length > 0.001 ? dirX / length : 0;

        const midX = (startWorld.x + endWorld.x) * 0.5;
        const midY = (startWorld.y + endWorld.y) * 0.5;
        const curveSign = Math.random() > 0.5 ? 1 : -1;
        const curveOffset = WeaponConfig.lightningChain.vfx.curveOffset * (0.5 + Math.random() * 0.8) * curveSign;
        const controlX = midX + nx * curveOffset;
        const controlY = midY + ny * curveOffset;

        for (let i = 0; i <= segmentCount; i++) {
            const t = i / segmentCount;
            const oneMinusT = 1 - t;

            const bx = oneMinusT * oneMinusT * startWorld.x + 2 * oneMinusT * t * controlX + t * t * endWorld.x;
            const by = oneMinusT * oneMinusT * startWorld.y + 2 * oneMinusT * t * controlY + t * t * endWorld.y;

            const edgeFactor = Math.sin(Math.PI * t); // 两端抖动更小
            const jitter = WeaponConfig.lightningChain.vfx.curveOffset * 0.15 * edgeFactor;
            const jx = (Math.random() * 2 - 1) * jitter;
            const jy = (Math.random() * 2 - 1) * jitter;

            points.push(v3(bx + jx, by + jy, 0));
        }

        points[0] = startWorld.clone();
        points[points.length - 1] = endWorld.clone();
        return points;
    }

    private drawLightningStroke(
        gfx: Graphics,
        points: Vec3[],
        originWorld: Vec3,
        thicknessMin: number,
        thicknessMax: number
    ) {
        if (points.length < 2) return;

        // 外层辉光：粗且透明，增强“放电”体积感
        for (let i = 0; i < points.length - 1; i++) {
            const a = points[i];
            const b = points[i + 1];
            const t = i / Math.max(1, points.length - 2);
            const localAx = a.x - originWorld.x;
            const localAy = a.y - originWorld.y;
            const localBx = b.x - originWorld.x;
            const localBy = b.y - originWorld.y;
            const base = thicknessMin + (thicknessMax - thicknessMin) * (0.35 + Math.random() * 0.65);

            gfx.lineCap = Graphics.LineCap.ROUND;
            gfx.lineJoin = Graphics.LineJoin.ROUND;
            gfx.lineWidth = base * 1.9;
            gfx.strokeColor = t < 0.5
                ? new Color(88, 120, 255, 95)
                : new Color(164, 92, 255, 88);
            gfx.moveTo(localAx, localAy);
            gfx.lineTo(localBx, localBy);
            gfx.stroke();
        }

        // 中层主电弧：蓝紫混合，锯齿粗细不均
        for (let i = 0; i < points.length - 1; i++) {
            const a = points[i];
            const b = points[i + 1];
            const t = i / Math.max(1, points.length - 2);
            const localAx = a.x - originWorld.x;
            const localAy = a.y - originWorld.y;
            const localBx = b.x - originWorld.x;
            const localBy = b.y - originWorld.y;
            const width = thicknessMin + (thicknessMax - thicknessMin) * (0.2 + Math.random() * 0.8);

            gfx.lineCap = Graphics.LineCap.ROUND;
            gfx.lineJoin = Graphics.LineJoin.ROUND;
            gfx.lineWidth = width;
            gfx.strokeColor = t < 0.5
                ? new Color(75, 155, 255, 220)
                : new Color(156, 90, 255, 210);
            gfx.moveTo(localAx, localAy);
            gfx.lineTo(localBx, localBy);
            gfx.stroke();
        }

        // 内芯高光：细白芯，提升“电流”冲击感
        for (let i = 0; i < points.length - 1; i++) {
            const a = points[i];
            const b = points[i + 1];
            const localAx = a.x - originWorld.x;
            const localAy = a.y - originWorld.y;
            const localBx = b.x - originWorld.x;
            const localBy = b.y - originWorld.y;

            gfx.lineCap = Graphics.LineCap.ROUND;
            gfx.lineJoin = Graphics.LineJoin.ROUND;
            gfx.lineWidth = Math.max(1.1, thicknessMin * 0.42);
            gfx.strokeColor = new Color(230, 240, 255, 235);
            gfx.moveTo(localAx, localAy);
            gfx.lineTo(localBx, localBy);
            gfx.stroke();
        }
    }

    private drawLightningForks(gfx: Graphics, points: Vec3[], originWorld: Vec3, thicknessMin: number) {
        if (points.length < 4) return;

        const forks = Math.max(2, WeaponConfig.lightningChain.vfx.forkCount);
        for (let i = 0; i < forks; i++) {
            const idx = 1 + Math.floor(Math.random() * (points.length - 3));
            const from = points[idx];
            const to = points[idx + 1];
            const vx = to.x - from.x;
            const vy = to.y - from.y;
            const len = Math.sqrt(vx * vx + vy * vy) || 1;

            // 法线方向做分叉
            const nx = -vy / len;
            const ny = vx / len;
            const sign = Math.random() > 0.5 ? 1 : -1;
            const forkLen = 16 + Math.random() * 28;

            const p1 = v3(from.x, from.y, 0);
            const p2 = v3(
                from.x + nx * forkLen * sign + (Math.random() * 2 - 1) * 8,
                from.y + ny * forkLen * sign + (Math.random() * 2 - 1) * 8,
                0
            );
            const p3 = v3(
                p2.x + nx * (6 + Math.random() * 10) * sign,
                p2.y + ny * (6 + Math.random() * 10) * sign,
                0
            );

            const localP1x = p1.x - originWorld.x;
            const localP1y = p1.y - originWorld.y;
            const localP2x = p2.x - originWorld.x;
            const localP2y = p2.y - originWorld.y;
            const localP3x = p3.x - originWorld.x;
            const localP3y = p3.y - originWorld.y;

            gfx.lineCap = Graphics.LineCap.ROUND;
            gfx.lineJoin = Graphics.LineJoin.ROUND;
            gfx.lineWidth = Math.max(1.2, thicknessMin * (0.5 + Math.random() * 0.4));
            gfx.strokeColor = new Color(160, 190, 255, 190);
            gfx.moveTo(localP1x, localP1y);
            gfx.lineTo(localP2x, localP2y);
            gfx.lineTo(localP3x, localP3y);
            gfx.stroke();
        }
    }

    private spawnLightningHitBurst(worldPos: Vec3) {
        const parent = BattleContext.ndWeapon || this.node.parent;
        if (!parent) return;

        const ring = this.acquireLightningImpactNode(parent, worldPos);
        const ringOpacity = ring.getComponent(UIOpacity)!;
        ringOpacity.opacity = 220;
        const ringGfx = ring.getComponent(Graphics)!;
        ringGfx.clear();
        ringGfx.lineWidth = 3.2;
        ringGfx.strokeColor = new Color(205, 220, 255, 230);
        ringGfx.circle(0, 0, 10);
        ringGfx.stroke();

        tween(ring)
            .to(0.12, { scale: v3(WeaponConfig.lightningChain.vfx.hitShockwaveRadius / 10, WeaponConfig.lightningChain.vfx.hitShockwaveRadius / 10, 1) })
            .call(() => (ringOpacity.opacity = 0))
            .call(() => {
                if (ring.isValid) {
                    Tween.stopAllByTarget(ring);
                    this.releaseLightningImpactNode(ring);
                }
            })
            .start();

        this.drawImpactBurstOnRing(ringGfx);
    }

    private shakeLightningView() {
        if (this.isLightningShaking || !this.node.scene) return;
        const cams = this.node.scene.getComponentsInChildren(FollowCamera);
        if (!cams || cams.length === 0) return;

        const distance = WeaponConfig.lightningChain.vfx.shakeDistance;
        const dur = WeaponConfig.lightningChain.vfx.shakeDuration;

        this.isLightningShaking = true;
        cams[0].playShake(dur, distance);
        this.scheduleOnce(() => {
            this.isLightningShaking = false;
        }, dur);
    }

    private prewarmLightningPools() {
        const parent = BattleContext.ndWeapon || this.node.parent;
        if (!parent) return;
        const boltPrewarm = Math.max(6, WeaponConfig.lightningChain.cast.chainCount * WeaponConfig.lightningChain.vfx.flickerCount);
        const impactPrewarm = Math.max(4, WeaponConfig.lightningChain.cast.chainCount * 2);
        for (let i = 0; i < boltPrewarm; i++) {
            const node = this.createLightningBoltNode(parent);
            this.releaseLightningBoltNode(node);
        }
        for (let i = 0; i < impactPrewarm; i++) {
            const node = this.createLightningImpactNode(parent);
            this.releaseLightningImpactNode(node);
        }
    }

    private createLightningBoltNode(parent: Node): Node {
        const node = new Node('LightningBolt');
        node.parent = parent;
        node.layer = parent.layer;
        node.addComponent(Graphics);
        const opacity = node.addComponent(UIOpacity);
        opacity.opacity = 0;
        return node;
    }

    private acquireLightningBoltNode(parent: Node, worldPos: Vec3): Node {
        const node = this.lightningBoltPool.pop() || this.createLightningBoltNode(parent);
        node.parent = parent;
        node.layer = parent.layer;
        node.active = true;
        node.setScale(1, 1, 1);
        node.setWorldPosition(worldPos);
        return node;
    }

    private releaseLightningBoltNode(node: Node) {
        const gfx = node.getComponent(Graphics);
        gfx?.clear();
        node.active = false;
        this.lightningBoltPool.push(node);
    }

    private createLightningImpactNode(parent: Node): Node {
        const node = new Node('LightningImpact');
        node.parent = parent;
        node.layer = parent.layer;
        node.addComponent(Graphics);
        const opacity = node.addComponent(UIOpacity);
        opacity.opacity = 0;
        return node;
    }

    private acquireLightningImpactNode(parent: Node, worldPos: Vec3): Node {
        const node = this.lightningImpactPool.pop() || this.createLightningImpactNode(parent);
        node.parent = parent;
        node.layer = parent.layer;
        node.active = true;
        node.setScale(1, 1, 1);
        node.setWorldPosition(worldPos);
        return node;
    }

    private releaseLightningImpactNode(node: Node) {
        const gfx = node.getComponent(Graphics);
        gfx?.clear();
        node.active = false;
        this.lightningImpactPool.push(node);
    }

    private drawImpactBurstOnRing(gfx: Graphics) {
        const burstCount = Math.max(6, WeaponConfig.lightningChain.vfx.burstParticles);
        for (let i = 0; i < burstCount; i++) {
            const ang = Math.random() * Math.PI * 2;
            const dist = 12 + Math.random() * 26;
            const x = Math.cos(ang) * dist;
            const y = Math.sin(ang) * dist;
            gfx.fillColor = i % 2 === 0 ? new Color(145, 190, 255, 210) : new Color(190, 125, 255, 205);
            gfx.circle(x, y, 1.6 + Math.random() * 2.2);
            gfx.fill();
        }
    }

}
