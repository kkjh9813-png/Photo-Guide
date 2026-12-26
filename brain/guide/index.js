// 장면 목록. 새 장면은 guide 폴더에 파일을 만들고 여기에 한 줄 추가한다
import * as person from './person.js';
import * as cafe from './cafe.js';
import * as land from './landscape.js';
import * as city from './building.js';
import * as room from './room.js';
import * as free from './free.js';
export const SCENES = { person, room, cafe, land, city, free };
export const TITLES = { person: '인물', room: '실내', land: '풍경', city: '도시·건물', cafe: '카페', free: '일반' }; // 메뉴에 보이는 순서
