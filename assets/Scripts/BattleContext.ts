import { Node, Prefab } from "cc";

/**
 * 战斗相关上下文
 */

export class BattleContext {
  static ndPlayer: Node; 
  static ndTextParent: Node;
  static ndMonsterParent: Node;
  static ndWeapon: Node;
  static onMonsterDeath: () => void;
}