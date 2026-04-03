import { _decorator, Component, Layers, Node } from 'cc';
import { Joystick } from './Joystick.ts';
import { Player } from './Player.ts';
import { BattleContext } from './BattleContext.ts';
import { Constant } from './Constant.ts';
import { Globals } from './Globals.ts';
import { Util } from './Util.ts';
import { Monster } from './JuniorMonster.ts';
import { BattleConfig } from './Config/BattleConfig.ts';
import { MonsterConfig } from './Config/MonsterConfig.ts';
import { InfiniteWorldBootstrap } from './World/InfiniteWorldBootstrap.ts';
import { BattlePause } from './BattlePause.ts';

const { ccclass, property } = _decorator;

@ccclass('Battle')
export class Battle extends Component {

    @property(Node) ndPlayer: Node;
    @property(Node) ndJoystick: Node;

    // @property(Node) ndCamera: Node;

    // 战斗场景
    protected onLoad(): void {
        BattleContext.ndPlayer = this.ndPlayer;

        const createSubNode = (name: string) => {
            const subNode = new Node(name);
            this.node.addChild(subNode);
            subNode.layer = Layers.Enum.UI_2D;
            return subNode;
        };

        BattleContext.ndMonsterParent = createSubNode('MonsterParent')
        BattleContext.ndTextParent = createSubNode('TextParent')
        BattleContext.ndWeapon = createSubNode('Weapon')

        const worldRoot = new Node('InfiniteWorldRoot');
        worldRoot.layer = Layers.Enum.UI_2D;
        const mapNode = this.node.getChildByName('map');
        const insertAt = mapNode ? mapNode.getSiblingIndex() : 0;
        this.node.insertChild(worldRoot, insertAt);
        worldRoot.addComponent(InfiniteWorldBootstrap);
    }

    protected onEnable(): void {
        const player = this.ndPlayer.getComponent(Player);

        this.ndJoystick.getComponent(Joystick).onTouchEvent((radian: number) => {
            player.moveDirection = radian;
            player.isMoveing = (radian !== 0);
        });

        // 示例：让玩家在 3 秒后加速
        this.scheduleOnce(() => {
            player.setSpeed(300); // 加速到 400 像素 / 秒
        }, 3);
    }

    protected onDisable(): void {
         
    }
 
    start() {
        // 加载预制体列表
        // const keys = Object.keys(Constant.PrefabUrl);
        // const promises: Promise<any>[] = []

        // keys.forEach(key => {
        //     const url = Constant.PrefabUrl[key];
        //     const p = ResUtil.loadPrefab(url).then((pf: Prefab) => {
        //         BattleContext.prefabs[url] = pf;
        //     })
        //     promises.push(p);
        // });

        // Promise.all(promises).then(() => {
        //     this._startGame();
        // })

        // 微信小游戏构建下资源初始化时序更严格，必须确保预制体已加载
        Globals.init().then(() => this._startGame());
        this.schedule(() => {
            if (BattlePause.isPaused) return;
            // 每5秒打印一次怪物数量
            const children = BattleContext.ndMonsterParent.children;

            console.log(`[Battle] 当前存活怪物数量: ${children.length}`);
        }, 5)
    }

    update(deltaTime: number) {
        // this.ndCamera.worldPosition = this.ndPlayer.worldPosition
    }

    protected onDestroy(): void {
        // 游戏结束销毁武器
    }

    private spawnMonsters(count: number) {
        const playerPos = BattleContext.ndPlayer.position;
        for (let i = 0; i < count; i++) {
            const node = Globals.getNode(Constant.PrefabUrl.JUNIOR_MONSTER, BattleContext.ndMonsterParent);
            const monsterPos = Util.getOffscreenPosition(playerPos, BattleConfig.spawnDistance);
            node.setPosition(monsterPos);
            const monsterComp = node.getComponent(Monster);
            monsterComp.speed = MonsterConfig.speed + Math.random() * BattleConfig.monsterSpeedRandomRange;
            monsterComp.setPlayerNode(BattleContext.ndPlayer);
        }
    }

    private checkAndSpawnMonsters() {
        if (BattlePause.isPaused) return;
        const count = BattleContext.ndMonsterParent.children.length;
        if (count < BattleConfig.minMonsterCount) {
            this.spawnMonsters(BattleConfig.spawnCount);
        }
    }

    private _startGame() {
        BattleContext.onMonsterDeath = () => this.checkAndSpawnMonsters();

        this.spawnMonsters(BattleConfig.initialMonsterCount);

        BattleContext.ndPlayer.getComponent(Player).startEndlessArrow();
        BattleContext.ndPlayer.getComponent(Player).startSurroundingSwords();
        BattleContext.ndPlayer.getComponent(Player).startFireball();
        BattleContext.ndPlayer.getComponent(Player).startLightningChain();
    }

    
}







