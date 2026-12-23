import { videoRoutes } from '../data/videoRoutes';
import { courtyardTrees } from '../data/courtyardTrees';
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { CAMERA_GROUPS, CAMERA_PRESETS, SKYBRIDGES } from '../data/hospitalData';
import { campusStreets } from './campusGround';
import { buildGroundCorridors, passageGaps } from './groundCorridors';
import { buildFieldParking } from './fieldParking';

const keep = <T>(item:T) => item;
const center = new THREE.Vector3();
const matrix = new THREE.Matrix4();
// Geometry is axis-aligned here for a conservative clearance check. Sample along
// each link, including the ends, so an angled turn cannot clip a long panel.
const roadSamples = campusStreets.map(({from,to})=>{
  const n=Math.ceil(Math.hypot(to.x-from.x,to.z-from.z)/0.2);
  return Array.from({length:n+1},(_,i)=>new THREE.Vector3(
    from.x+(to.x-from.x)*i/n,0,from.z+(to.z-from.z)*i/n,
  ));
});

// Test geometry at body height, not roof outlines. A route under a canopy is valid.
function checkClearance(group:THREE.Group, radius:number) {
  const collisions = new Set<string>();
  group.traverse(mesh=>{
    if(!(mesh instanceof THREE.InstancedMesh)) return;
    mesh.geometry.computeBoundingBox();
    const bounds = new THREE.Box3();
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,matrix);
      bounds.copy(mesh.geometry.boundingBox!).applyMatrix4(matrix);
      if(bounds.max.y<0.65 || bounds.min.y>1.91) continue;
      bounds.getCenter(center);
      bounds.min.y=bounds.max.y=0;
      for (const line of roadSamples) {
        if (line.some(pt=>bounds.distanceToPoint(pt)<radius)) {
          collisions.add(`Vật cản tại (${center.x.toFixed(2)}, ${center.z.toFixed(2)})`);
        }
      }
    }
  });
  assert.deepEqual([...collisions],[]);
}

test('Các dãy xe, cột mái và bồn cây chừa lối trên mạng đường',()=>{
  checkClearance(buildFieldParking(keep,keep),1.05);
});

test('Mọi hành lang có lối mở và không chắn trục đường',()=>{
  for(const bridge of SKYBRIDGES) {
    const [a,b]=passageGaps[bridge.id];
    assert.ok(a>0 && b-a>=5 && b<Math.hypot(bridge.to.x-bridge.from.x,bridge.to.z-bridge.from.z));
  }
  checkClearance(buildGroundCorridors(keep,keep),1);
});

test('Thân cây trong sân nằm ngoài lối đi giữa đường',()=>{
  const conflicts=courtyardTrees.filter(([x,z,s])=>roadSamples.some(line=>
    line.some(p=>Math.hypot(x-p.x,z-p.z)<1.1+0.216*s)));
  assert.deepEqual(conflicts,[]);
});

test('Mỗi góc nhìn trong bản dựng có đúng một mục chọn theo khu',()=>{
  const ids = CAMERA_GROUPS.flatMap(group=>group.views.map(view=>view.id));
  assert.deepEqual(ids.sort(),CAMERA_PRESETS.map(p=>p.id).sort());
  assert.equal(new Set(ids).size,ids.length);
});

test('Mốc video đi theo thứ tự quay và giữ được góc nhìn ngang tầm mắt',()=>{
  assert.equal(videoRoutes.length,3);
  videoRoutes.forEach(({views},index)=>{
    let last=-1;
    for(const {id,position,target} of views){
      const [route,time]=id.split('_');
      assert.equal(route,'v'+(index+1));
      assert.ok(Number(time)>last && Number(time)<[375,713,545][index]);
      last=Number(time);
      const eye=new THREE.Vector3(...position);
      const distance=eye.distanceTo(new THREE.Vector3(...target));
      assert.ok(eye.y>=1.45 && eye.y<=1.85 && distance>=2,id);
      assert.ok((target[1]-eye.y)/distance<0.8,id);
    }
  });
});
