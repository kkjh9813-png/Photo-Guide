// 장면 목록. 새 장면은 guide 폴더에 파일을 만들고 여기에 한 줄 추가한다
import * as now from './compose.js';
import * as person from './person.js';
import * as cafe from './cafe.js';
import * as land from './landscape.js';
import * as city from './building.js';
import * as room from './room.js';
import { selfie, wild, urban, view, mix } from './stories.js';
import * as free from './free.js';
export const SCENES = { now, selfie, person, wild, urban, room, land, view, mix, city, cafe, free };
export const TITLES = { now: '즉석 구도', selfie: '셀카', person: '인물', wild: '자연+인물', urban: '도시+인물', room: '실내', land: '자연·풍경', view: '도시풍경', mix: '도시+자연', city: '도시·건물', cafe: '카페', free: '일반' }; // 메뉴에 보이는 순서
