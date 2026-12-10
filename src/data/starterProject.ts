import {
  rollDailyWeather,
  type ProjectData,
  type SaveState,
} from '../core/index.ts';
import starterProjectJson from './starterProject.json';

/** 預設範例專案資料（從 src/data/starterProject.json 載入並深拷貝） */
export function createStarterProject(): ProjectData {
  return structuredClone(starterProjectJson as ProjectData);
}

/** 建立預設 4 人初始隊伍存檔 */
export function createStarterSaveState(project: ProjectData): SaveState {
  return {
    mapId: project.meta.startMapId,
    position: { ...project.meta.startPosition },
    gold: 500,
    gems: 10,
    bank: { gold: 0, gems: 0 },
    food: 20,
    day: 1,
    timeMinutes: 480,
    weather: rollDailyWeather(),
    flags: {},
    triggeredEventIds: [],
    exploredTiles: {
      [project.meta.startMapId]: [
        `${project.meta.startPosition.x},${project.meta.startPosition.y}`,
      ],
    },
    party: [
      {
        id: 'hero_1',
        name: '亞瑟',
        portraitAssetId: 'portrait_knight',
        raceId: 'human',
        classId: 'knight',
        isHireling: false,
        level: 1,
        xp: 120,
        hp: { current: 26, max: 26 },
        sp: { current: 0, max: 0 },
        stats: {
          might: 15,
          intelligence: 9,
          personality: 10,
          endurance: 14,
          speed: 11,
          accuracy: 12,
          luck: 10,
        },
        status: 'normal',
        skillIds: ['cartography'],
        spellIds: [],
        inventory: [
          { itemId: 'iron_sword', equipped: true },
          { itemId: 'leather_armor', equipped: true },
          { itemId: 'healing_potion', equipped: false },
        ],
      },
      {
        id: 'hero_2',
        name: '希爾薇',
        portraitAssetId: 'portrait_archer',
        raceId: 'elf',
        classId: 'archer',
        isHireling: false,
        level: 1,
        xp: 120,
        hp: { current: 18, max: 18 },
        sp: { current: 6, max: 6 },
        stats: {
          might: 11,
          intelligence: 13,
          personality: 10,
          endurance: 10,
          speed: 15,
          accuracy: 15,
          luck: 12,
        },
        status: 'normal',
        skillIds: [],
        spellIds: ['magic_arrow'],
        inventory: [
          { itemId: 'oak_bow', equipped: true },
          { itemId: 'leather_armor', equipped: true },
        ],
      },
      {
        id: 'hero_3',
        name: '羅蘭',
        portraitAssetId: 'portrait_cleric',
        raceId: 'human',
        classId: 'cleric',
        isHireling: false,
        level: 1,
        xp: 120,
        hp: { current: 20, max: 20 },
        sp: { current: 12, max: 12 },
        stats: {
          might: 10,
          intelligence: 11,
          personality: 15,
          endurance: 12,
          speed: 10,
          accuracy: 11,
          luck: 11,
        },
        status: 'normal',
        skillIds: [],
        spellIds: ['first_aid', 'group_heal'],
        inventory: [
          { itemId: 'oak_staff', equipped: true },
          { itemId: 'leather_armor', equipped: true },
        ],
      },
      {
        id: 'hero_4',
        name: '梅林',
        portraitAssetId: 'portrait_sorcerer',
        raceId: 'elf',
        classId: 'sorcerer',
        isHireling: false,
        level: 1,
        xp: 120,
        hp: { current: 14, max: 14 },
        sp: { current: 16, max: 16 },
        stats: {
          might: 7,
          intelligence: 16,
          personality: 11,
          endurance: 9,
          speed: 13,
          accuracy: 11,
          luck: 12,
        },
        status: 'normal',
        skillIds: [],
        spellIds: ['magic_arrow', 'fireball', 'wizard_eye', 'lloyds_beacon'],
        inventory: [
          { itemId: 'oak_staff', equipped: true },
          { itemId: 'healing_potion', equipped: false },
        ],
      },
    ],
  };
}
