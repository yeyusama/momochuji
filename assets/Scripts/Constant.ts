// 碰撞引擎 碰撞层次

export class Constant {

  static readonly ColliderGroup = {
    DEFAULT: 1 << 0,
    PLAYER: 1 << 1,
    MONSTER: 1 << 2,
    PLAYER_WEAPON: 1 << 3,
    MONSTER_WEAPON: 1 << 4,
    OBSTACLE: 1 << 5,
  }

  static readonly PrefabUrl = {
    DAMAGE_TEXT: 'DamageText',
    JUNIOR_MONSTER: 'JuniorMonster',
    WEAPON_ARROWHEAAD: 'weapon_arrowheaad',
    SURROUND: 'Surround',
    SWORD: 'Sword'    
  }

  static readonly WeaponTag = {
    ARROWHEAAD: 0,
    SWORD: 1,
    FIREBALL: 2,
    LIGHTNING: 3,
  }
}
