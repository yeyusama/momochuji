import { _decorator, Component, Node, Sprite, SpriteFrame, Vec3, v3, Collider2D, Contact2DType, tween } from 'cc';
import { BattleContext } from './BattleContext.ts';
import { Constant } from './Constant.ts';
import { Util } from './Util.ts';
import { Weapon } from './Weapon.ts';
import { Sword } from './Sword.ts';
import { Globals } from './Globals.ts';
import { MonsterConfig } from './Config/MonsterConfig.ts';
import { BattlePause } from './BattlePause.ts';
const { ccclass, property } = _decorator;

@ccclass('Monster')
export class Monster extends Component {

    @property([SpriteFrame])
    standFrames: SpriteFrame[] = [];   // 站立动画

    @property([SpriteFrame])
    runFrames: SpriteFrame[] = [];     // 移动动画

    @property([SpriteFrame])
    hitFrames: SpriteFrame[] = [];     // 受击动画帧

    @property(SpriteFrame)
    deathFrame: SpriteFrame = null;    // 死亡图片

    @property
    speed: number = MonsterConfig.speed;

    @property
    standFrameRate: number = MonsterConfig.standFrameRate;

    @property
    hitEffectDuration: number = MonsterConfig.hitEffectDuration;

    @property
    deathDelay: number = MonsterConfig.deathDelay;

    @property(Node)
    private playerNode: Node = null;

    moveDirection: number = 0;
    isMoveing: boolean = false;

    hp: number = MonsterConfig.hp;
    ap: number = MonsterConfig.ap;
    dp: number = MonsterConfig.dp;

    // 角色左右转向
    private originalScaleX: number = 1;
    private originalScaleY: number = 1;

    private sprite: Sprite | null = null;
    private frameIndex: number = 0;
    private frameTimer: number = 0;
    private currentAnim: 'stand' | 'run' | 'hit' | 'death' = 'stand';
    private targetDirection: Vec3 = v3(0, 0, 0); // 追踪方向
    private isActive: boolean = true; // 怪物是否活跃（用于后期死亡停止）
    private isDead: boolean = false; // 是否已死亡
    private isStunned: boolean = false; // 是否被硬直
    private stunTimer: number = 0; // 硬直剩余时间

    // 碰撞相关
    protected onEnable(): void {
        const collider = this.node.getComponent(Collider2D)
        if(collider) {
            collider.enabled = true;
            collider.group = Constant.ColliderGroup.MONSTER;
            collider.on(Contact2DType.BEGIN_CONTACT, this.onBeginContact, this);
            collider.on(Contact2DType.END_CONTACT, this.onEndContact, this);
        }

        this.hp = MonsterConfig.hp;
        this.isDead = false;
        this.isActive = true;
        this.playAnim('stand');
    }

    protected onDisable(): void {
        const collider = this.node.getComponent(Collider2D)
        if(collider) {
            collider.off(Contact2DType.BEGIN_CONTACT, this.onBeginContact, this);
            collider.off(Contact2DType.END_CONTACT, this.onEndContact, this);
        }
    }

    start() {
        this.sprite = this.getComponent(Sprite);
        this.originalScaleX = this.node.scale.x;
        this.originalScaleY = this.node.scale.y;
        this.playAnim('stand');

        // 如果没有手动指定玩家节点，尝试多种方式查找
        if (!this.playerNode) {
            const player = this.findPlayerNode();
            if (player) {
                this.playerNode = player;
            } else {
                // 如果找不到，尝试使用 BattleContext
                if (typeof BattleContext !== 'undefined' && BattleContext.ndPlayer) {
                    this.playerNode = BattleContext.ndPlayer;
                }
            }
        }
        
        // 如果还是找不到，记录警告
        if (!this.playerNode) {
            console.warn('Monster cannot find player node');
        }
    }

    update(deltaTime: number) {
        if (BattlePause.isPaused) return;

        // 硬直状态处理
        if (this.isStunned) {
            this.stunTimer -= deltaTime;
            if (this.stunTimer <= 0) {
                this.isStunned = false;
            }
            this.updateAnimation(deltaTime);
            return;
        }

        // 如果怪物不活跃或已死亡，不执行移动逻辑
        if (!this.isActive || this.isDead) return;
        
        // 如果玩家节点不存在，尝试重新查找
        if (!this.playerNode) {
            const player = this.findPlayerNode();
            if (player) {
                this.playerNode = player;
            } else {
                // 如果还是找不到玩家，停止移动和动画
                this.isMoveing = false;
                this.updateAnimation(deltaTime);
                return;
            }
        }

        // 计算到玩家的方向向量
        const playerPos = this.playerNode.position;
        const monsterPos = this.node.position;
        
        this.targetDirection.x = playerPos.x - monsterPos.x;
        this.targetDirection.y = playerPos.y - monsterPos.y;
        
        // 计算到玩家的距离
        const distance = Math.sqrt(
            this.targetDirection.x * this.targetDirection.x + 
            this.targetDirection.y * this.targetDirection.y
        );

        // 移动逻辑：一直追踪玩家，只要距离大于一个很小的值（避免抖动）
        if (distance > 5) { // 设置一个很小的阈值防止抖动
            this.isMoveing = true;
            
            // 归一化方向向量
            const dirX = this.targetDirection.x / distance;
            const dirY = this.targetDirection.y / distance;
            
            // 计算移动量
            const dx = dirX * this.speed * deltaTime;
            const dy = dirY * this.speed * deltaTime;
            
            // 更新位置
            this.node.setPosition(
                this.node.position.x + dx,
                this.node.position.y + dy
            );

            // 更新移动方向用于动画
            this.moveDirection = Math.atan2(dirY, dirX);
        } else {
            this.isMoveing = false;
        }

        // 左右翻转：根据移动方向决定面向
        if (this.targetDirection.x < 0) {
            this.node.setScale(-this.originalScaleX, this.originalScaleY, 1); // 向左
        } else if (this.targetDirection.x > 0) {
            this.node.setScale(this.originalScaleX, this.originalScaleY, 1);  // 向右
        }

        // 更新动画（死亡状态不更新移动动画）
        if (this.currentAnim !== 'death' && this.currentAnim !== 'hit') {
            this.updateAnimation(deltaTime);
        }
    }

    onBeginContact (selfCollider: Collider2D, otherCollider: Collider2D) {
        // 只在两个碰撞体开始接触时被调用一次
        if(otherCollider.group === Constant.ColliderGroup.PLAYER_WEAPON) {
            switch (otherCollider.tag) {
                case Constant.WeaponTag.ARROWHEAAD: {
                    const wp = otherCollider.node.getComponent(Weapon);
                    if (!wp || !otherCollider.node.isValid) break;
                    Util.showText(
                        `${wp.attack}`,
                        this.node.worldPosition,
                        BattleContext.ndTextParent
                    );
                    this.hurt(wp.attack);
                    wp.recycleAfterHit();
                    break;
                }

                case Constant.WeaponTag.SWORD:
                    Util.showText(
                        `${otherCollider.node.getComponent(Sword).attack}`,
                        this.node.worldPosition, 
                        BattleContext.ndTextParent
                    );
                    // 受伤
                    this.hurt(otherCollider.node.getComponent(Sword).attack)
                    break;

                case Constant.WeaponTag.LIGHTNING:
                    Util.showText(
                        `${otherCollider.node.getComponent(Weapon).attack}`,
                        this.node.worldPosition, 
                        BattleContext.ndTextParent
                    );
                    this.hurt(otherCollider.node.getComponent(Weapon).attack)
                    this.stun(0.3)
                    break;
            
                default:
                    break;
            }
        } 
    }

    onEndContact (selfCollider: Collider2D, otherCollider: Collider2D) {
        // 只在两个碰撞体结束接触时被调用一次
    }

    // 查找玩家节点的方法
    private findPlayerNode(): Node | null {
        // 方法1：通过名称查找
        let player = this.node.scene.getChildByName('Player');
        if (!player) {
            // 方法2：通过组件类型查找
            const playerComponents = this.node.scene.getComponentsInChildren('Player');
            if (playerComponents && playerComponents.length > 0) {
                player = playerComponents[0].node;
            }
        }
        return player;
    }

    // 动画更新逻辑提取为单独方法
    private updateAnimation(deltaTime: number) {
        this.frameTimer += deltaTime;
        const frames = this.currentAnim === 'run' ? this.runFrames : this.standFrames;

        // 计算帧率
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

    // 设置玩家节点引用（可以在运行时动态设置）
    setPlayerNode(playerNode: Node) {
        this.playerNode = playerNode;
    }

    // 停止怪物（用于死亡等情况）
    stop() {
        this.isActive = false;
        this.isMoveing = false;
    }

    // 重新激活怪物
    activate() {
        this.isActive = true;
    }

    // 硬直方法
    stun(duration: number) {
        this.isStunned = true;
        this.stunTimer = duration;
        this.isMoveing = false;
    }

    // 受伤方法
    hurt(val: number) {
        // 如果已经死亡，不再处理受伤
        if (this.isDead) return;
        
        this.hp -= val;
        
        // 触发受击效果
        this.playHitEffect();
        
        if(this.hp <= 0){
            this.die();
        }
    }

    // 受击效果
    private playHitEffect() {
        // 切换到受击状态
        this.playAnim('hit');
        
        // 一段时间后恢复到之前的动画状态
        tween(this.node)
            .delay(this.hitEffectDuration)
            .call(() => {
                if (!this.isDead && this.node && this.node.isValid) {
                    if (this.isMoveing) {
                        this.playAnim('run');
                    } else {
                        this.playAnim('stand');
                    }
                }
            })
            .start();
    }

    // 死亡方法
    private die() {
        this.isDead = true;
        this.isActive = false;
        this.isMoveing = false;
        
        // 播放死亡动画
        this.playAnim('death');
        
        // 禁用碰撞器
        const collider = this.node.getComponent(Collider2D);
        if (collider) {
            collider.enabled = false;
        }
        
        // 延迟归还到对象池
        tween(this.node)
            .delay(this.deathDelay)
            .call(() => {
                if (this.node && this.node.isValid) {
                    Globals.putNode(this.node);
                    this.onDeath();
                }
            })
            .start();
    }

    private onDeath() {
        if (BattleContext.onMonsterDeath) {
            BattleContext.onMonsterDeath();
        }
    }

    private playAnim(anim: 'stand' | 'run' | 'hit' | 'death') {
        this.currentAnim = anim;
        this.frameIndex = 0;
        this.frameTimer = 0;

        let frames: SpriteFrame[] = [];
        
        switch(anim) {
            case 'stand':
                frames = this.standFrames;
                break;
            case 'run':
                frames = this.runFrames;
                break;
            case 'hit':
                frames = this.hitFrames.length > 0 ? this.hitFrames : this.standFrames;
                break;
            case 'death':
                if (this.deathFrame) {
                    // 使用死亡图片
                    if (this.sprite) {
                        this.sprite.spriteFrame = this.deathFrame;
                    }
                    return; // 不继续处理帧动画
                } else {
                    frames = this.standFrames;
                }
                break;
        }

        if (this.sprite && frames.length > 0) {
            this.sprite.spriteFrame = frames[0];
        }
    }
}