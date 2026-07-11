import { circleAabbResolve } from "../shared/math.js";
export class CollisionSystem{
  constructor(level){this.level=level}
  moveCircle(position,delta,radius){const result=position.clone();result.x+=delta.x;this.resolve(result,radius);result.z+=delta.z;this.resolve(result,radius);return result}
  resolve(position,radius){for(let pass=0;pass<3;pass++){let moved=false;for(const box of this.level.getCollisionBoxes()){const push=circleAabbResolve(position,radius,box);if(push){position.x+=push.x;position.z+=push.y;moved=true}}if(!moved)break}return position}
}
