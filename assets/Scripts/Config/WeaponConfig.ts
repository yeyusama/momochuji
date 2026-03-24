// 武器配置
export const WeaponConfig = {
    // 箭矢
    arrow: {
        cast: {
            delay: 1.2,            // 发射间隔（秒）
        },
        damage: {
            attackMultiplier: 1.1,  // 攻击力倍率（最终伤害 = Player.ap * multiplier）
        },
        motion: {
            speed: 10,              // 飞行速度
            resist: 0.1,            // 阻力（每帧速度衰减）
        },
    },

    // 旋转剑阵伤害（由 Sword 组件读取）
    sword: {
        damage: {
            attackMultiplier: 1.2, // 攻击力倍率（最终伤害 = Player.ap * multiplier）
        },
    },

    // 火球
    fireball: {
        cast: {
            delay: 1.2,                 // 发射间隔（秒）
            spread: 14 * Math.PI / 180, // 散射角度（弧度）
        },
        damage: {
            attackMultiplier: 1.3,      // 攻击力倍率（最终伤害 = Player.ap * multiplier）
        },
        projectile: {
            speed: 820,                 // 飞行速度
            radius: 10,                 // 碰撞半径
            lifetime: 2.0,              // 存在时间（秒）
        },
    },

    // 旋转剑阵
    surround: {
        orbit: {
            angleSpeed: 90,       // 旋转速度（度/秒）
            radius: 350,           // 旋转半径
            swordCount: 8,         // 剑数量
        },
    },

    // 闪电链
    lightningChain: {
        cast: {
            delay: 2,              // 释放间隔（秒）
            castCount: 1,            // 每次释放的闪电链条数（1/2/3...）
            chainCount: 3,           // 命中数量（1=首个目标，2=再链接1个随机目标）
            maxBounceRange: 360,     // 连锁最大距离
        },
        damage: {
            attackMultiplier: 0.8,   // 攻击力倍率（最终伤害 = Player.ap * multiplier）
        },
        vfx: {
            lineLife: 0.52,          // 闪电线条持续时间（秒）
            flickerCount: 3,         // 同一次闪电重绘次数（越高越“抽搐”）
            flickerInterval: 0.028,  // 重绘间隔（秒）
            burstParticles: 20,      // 命中点爆发粒子数量
            curveOffset: 58,         // 弯曲偏移强度
            thicknessMin: 4.5,       // 最小粗细
            thicknessMax: 9.5,       // 最大粗细
            forkCount: 5,            // 分叉数量
            hitShockwaveRadius: 36,  // 命中冲击环半径
            shakeDistance: 5,        // 屏幕震动幅度
            shakeDuration: 0.07,     // 屏幕震动时长
        },
    },
}