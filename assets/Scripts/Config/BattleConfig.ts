// 战斗配置
export const BattleConfig = {
    initialMonsterCount: 100, // 初始生成怪物数量
    minMonsterCount: 10,      // 最低存活怪物数量，低于此值时补充
    spawnCount: 20,           // 每次补充生成的数量
    spawnDistance: 600,       // 生成位置距离玩家的距离（像素）
    monsterSpeedRandomRange: 0, // 额外速度随机范围（最终速度=MonsterConfig.speed + [0, range]）
}