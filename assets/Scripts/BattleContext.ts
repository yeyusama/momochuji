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

  /** 供 ChunkBiomeResolver 等按等级切地表；无等级系统时默认 1 */
  static playerLevel: number = 1;
}