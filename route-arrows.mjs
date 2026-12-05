import { walkway } from "./places.mjs";

export const arrowOutline = [[-1.45,-1.55],[1.80,0],[-1.45,1.55],[-.68,0]];

export function routeArrows(result) {
  if (!result) return [];
  const segments = new Map();
  for (const {from,place} of result.steps) {
    if (from === null) continue;
    const path = walkway(from,place).reduce((points,next) => {
      if (points.length > 1) {
        const [a,b] = points.slice(-2);
        const dx = b[0]-a[0], dz = b[1]-a[1];
        const tx = next[0]-b[0], tz = next[1]-b[1];
        if (Math.abs(dx*tz-dz*tx) < 1e-6 && dx*tx+dz*tz > 0) points.pop();
      }
      return points.concat([next]);
    }, []);
    const leg = path.slice(1).map((end,index) => {
      const start = path[index];
      return {start,end,length:Math.hypot(end[0]-start[0],end[1]-start[1])};
    });
    const longest = Math.max(...leg.map(({length}) => length));
    for (const {start,end,length} of leg) {
      if (length < 12 && length !== longest) continue;
      const forward = start[0] < end[0] || (start[0] === end[0] && start[1] < end[1]);
      const [a,b] = forward ? [start,end] : [end,start];
      const key = a.join(",") + ":" + b.join(",");
      if (!segments.has(key)) segments.set(key,{a,b,length,directions:new Set()});
      segments.get(key).directions.add(forward ? 1 : -1);
    }
  }

  return [...segments.values()].flatMap(({a,b,length,directions}) => {
    const [x,z] = a;
    const dx = b[0]-x;
    const dz = b[1]-z;
    const angle = Math.atan2(dz,dx);
    if (directions.size === 2) {
      return [
        {x:x+dx*.72,z:z+dz*.72,angle},
        {x:x+dx*.28,z:z+dz*.28,angle:angle+Math.PI},
      ];
    }
    const bearing = directions.has(1) ? angle : angle+Math.PI;
    return (length > 35 ? [.32,.68] : [.5]).map(t => ({x:x+dx*t,z:z+dz*t,angle:bearing}));
  });
}
