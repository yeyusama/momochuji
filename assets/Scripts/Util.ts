import { error, instantiate, Label, Prefab, resources, Vec3, Node, tween, randomRangeInt, random, v3 } from "cc";

import { Monster } from "./JuniorMonster.ts";
import { BattleContext } from "./BattleContext.ts";
import { Globals } from "./Globals.ts";
import { Constant } from "./Constant.ts";
export class Util {

  static showText(text: string, worldPos: Vec3, parent: Node){
    // const ndText =  instantiate(pf);
    const ndText =  Globals.getNode(Constant.PrefabUrl.DAMAGE_TEXT, parent);
    // ndText.parent = parent;

    ndText.getComponent(Label).string = text;
    ndText.setWorldPosition(worldPos);

    const newPos = v3(worldPos);
    newPos.add3f(randomRangeInt(-10, 10), 30, 0);
    ndText.setWorldPosition(newPos);
    ndText.setScale(1, 1);
    // 文字放大 等待  消失

    tween(ndText)
    .to(0.1, {scale: new Vec3(1.5, 1.5, ndText.scale.z)})
    .delay(0.5)
    .to(0.1, {scale: new Vec3(0.1, 0.1, ndText.scale.z)})
    .call(() => {
      ndText.destroy();
    }).start();
  }

  // 重复动态生成怪物
  static createMonster(prefab: Prefab, parent: Node) {
    const ndMonster = instantiate(prefab);
    ndMonster.parent = parent;

    return ndMonster;
  } 

  // 生成屏幕外位置的方法
  static getOffscreenPosition(center: Vec3, padding: number): Vec3 {
      // 随机选择生成在哪个方向（上、下、左、右）
      const direction = Math.floor(Math.random() * 4);
      
      let x, y;
      
      switch(direction) {
          case 0: // 左侧
              x = center.x - padding - Math.random() * 500;
              y = center.y + (Math.random() - 0.5) * padding * 2;
              break;
          case 1: // 右侧
              x = center.x + padding + Math.random() * 500;
              y = center.y + (Math.random() - 0.5) * padding * 2;
              break;
          case 2: // 上方
              x = center.x + (Math.random() - 0.5) * padding * 2;
              y = center.y + padding + Math.random() * 500;
              break;
          case 3: // 下方
              x = center.x + (Math.random() - 0.5) * padding * 2;
              y = center.y - padding - Math.random() * 500;
              break;
          default:
              x = center.x;
              y = center.y;
      }
      
      return new Vec3(x, y, 0);
  }

  static moveNode(node: Node, radian: number, distance: number) {
     const x = node.position.x + Math.cos(radian) * distance;
     const y = node.position.y + Math.sin(radian) * distance;
     node.setPosition(x, y);
  }

  static getRadian(start: Vec3, end: Vec3) {
    return Math.atan2(end.y - start.y, end.x - start.x);
  }
}
