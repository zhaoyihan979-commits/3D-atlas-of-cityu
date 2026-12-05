export const places = {
  1: { short: "Festival Walk", local: "又一城", x: -88, z: 51, y: 19, gate: [-93, 35] },
  2: { short: "YEUNG", local: "楊建文學術樓", x: -77, z: -19, y: 24, gate: [-93, 5.5] },
  3: { short: "BOC & Pool", local: "中國銀行（香港）綜合樓與游泳池", x: -25, z: -25, y: 18, labelOffset: [-5, 3], gate: [-26, -7] },
  4: { short: "LI", local: "李達三葉耀珍學術樓", x: 11, z: -26, y: 32, gate: [21, -4] },
  5: { short: "LAU", local: "劉鳴煒學術樓", x: 4, z: 8, y: 42, labelOffset: [-4, 0], gate: [-3, 22] },
  6: { short: "CityU Plaza", local: "城大廣場", x: -30, z: 6, y: 7, gate: [-22, 16.9] },
  7: { short: "International Centre", local: "城大國際中心", x: 62, z: 41, y: 28, gate: [54, 29] },
  8: { short: "Creative Media Centre", local: "邵逸夫創意媒體中心", x: 98, z: -26, y: 40, gate: [89, -9] },
};

export const contextBuildings = [
  {name:"Mong Man Wai Building",x:-104,z:12.1,size:7.15,height:7.9},
  {name:"Fong Yun-wah Building",x:-83.5,z:12.1,size:7.15,height:7.2},
  {name:"Yip Kit Chuen Building",x:-67.4,z:12.3,size:6.95,height:7.7},
  {name:"Cheng Yick-chi Building",x:-51.6,z:12.5,size:6.95,height:7.2},
];

const yeungForecourt = [[-78,5.5],[-60,5.5],[-45,5.5]];
const bocWestWalk = [[-39,-5],[-43.75,-.5],[-43.75,17.3]];
const plazaOpening = [-21.8,20.75];
const lauForecourt = [[-14,22.2],[-19,22.1]];
export const plazaWalk = [places[5].gate,...lauForecourt,plazaOpening,places[6].gate];

const bends = {
  "1:2": [[-93, 19]],
  "1:5": [[-84, 28], [-53, 23.6], [-31, 24], [-15, 24]],
  "1:8": [[-84, 28], [-53, 23.6], [-31, 24], [-15, 24], [19, 27], [39, 29], [49, 9], [65, -7], [81, -8]],
  "2:3": [...yeungForecourt,[-43.75,-.5],[-39,-5],[-32,-7]],
  "2:6": [...yeungForecourt,[-43.75,17.3],[-36,20.4],[-29,22.1],plazaOpening],
  "3:4": [[-18, -6], [-4, -4], [3, -2], [12, -.8]],
  "3:5": [...bocWestWalk,[-36,20.4],[-29,22.1],[-19,22.1],[-14,22.2]],
  "3:6": [...bocWestWalk,[-36,20.4],[-29,22.1],plazaOpening],
  "4:5": [[28, -.5], [34, 4], [35, 13], [29, 20], [13, 23]],
  "5:6": [...lauForecourt,plazaOpening],
  "5:7": [[13, 23], [28, 24], [39, 29]],
  "5:8": [[13, 23], [28, 24], [38, 26], [49, 9], [65, -7], [81, -8]],
  "7:8": [[58, 13], [69, 0], [81, -8]],
};

export function walkway(from, to) {
  const low = Math.min(from, to);
  const high = Math.max(from, to);
  const points = [places[low].gate, ...bends[low + ":" + high], places[high].gate];
  return from === low ? points : points.reverse();
}
