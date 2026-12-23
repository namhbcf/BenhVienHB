import * as THREE from 'three';
import { SKYBRIDGES } from '../data/hospitalData';

// Open intervals along each run, measured from its first endpoint. A vehicle
// crossing has no side panels or columns. At the tee both arms must stay open.
export const passageGaps: Record<string, [number, number]> = {
  br_b4_b3: [4.35, 11.7],
  br_b3_a1: [9.5, 15.8],
  br_b8_b6: [13.85, 19.65],
  br_b3_tee: [1.55, 8.8],
  br_b8_b7: [2.45, 8.6],
  br_b6_b7: [2.32, 8.55],
  br_b6_b5: [3, 9.15],
  br_b7_b9: [6.74, 14.05],
};

export function buildGroundCorridors(
  geo:<T extends THREE.BufferGeometry>(g:T)=>T,
  mat:<T extends THREE.Material>(m:T)=>T,
) {
  const group = new THREE.Group();
  const solid: [THREE.Matrix4, number][] = [];
  const panes: THREE.Matrix4[] = [];
  const temp = new THREE.Object3D();
  const post = 0xdab885, dark = 0x393934;
  for (const br of SKYBRIDGES) {
    if (br.elevationY) continue;
    const dx = br.to.x-br.from.x, dz = br.to.z-br.from.z;
    const length = Math.hypot(dx,dz);
    const end = br.id === 'br_b3_tee' ? length-2.34 : length;
    const frame = new THREE.Matrix4().makeRotationY(Math.atan2(dx,dz));
    frame.setPosition(br.from.x,0.12,br.from.z);
    const box = (x:number,y:number,z:number,w:number,h:number,d:number,color:number|null)=>{
      temp.position.set(x,y,z);
      temp.scale.set(w,h,d);
      temp.updateMatrix();
      const matrix=frame.clone().multiply(temp.matrix);
      if(color===null) panes.push(matrix);
      else solid.push([matrix,color]);
    };
    const [a,b]=passageGaps[br.id];
    const width=br.width;
    const crossingWidth=b-a;
    const center=(a+b)/2;
    // The road surface continues through the portal, flush with the pedestrian floor.
    box(0,4.23,end/2,width+0.22,0.35,end,post);
    box(0,4.42,end/2,width+0.27,0.075,end,0x9b9c94);
    box(0,4.37,center,width+0.45,0.7,crossingWidth+1.12,post);
    // Raised rectangular surrounds at the B7 and B3 crossings.
    if (br.id === 'br_b7_b9' || br.id === 'br_b4_b3') {
      for (const side of [-1,1]) {
        const edge = side*(width/2+0.26);
        box(edge,4.54,center,0.46,1.02,crossingWidth+1.36,0xd3ae7f);
        box(edge,4.02,center,0.47,0.12,crossingWidth,0x756653);
        for (const z of [a-0.33,b+0.33]) {
          box(edge,2.03,z,0.46,4.06,0.66,0xd3ae7f);
          box(edge,0.24,z,0.53,0.45,0.72,0x775a4d);
        }
      }
    }
    for (const [lo,hi] of [[0,a],[b,end]]) {
      const span=hi-lo;
      // The emergency vehicle bay on the west end has its own canopy.
      if(span<0.1 || (br.id==='br_b4_b3' && lo===0)) continue;
      box(0,0.06,(lo+hi)/2,width,0.12,span,0xbcbab2);
      const count=Math.ceil(span/4.65);
      const step=span/count;
      for(let i=0;i<count;i++){
        const z=lo+step*(i+0.5);
        box(0,4.036,z,0.32,0.04,1.18,0xf6f3dc);
        for(const side of [-1,1]){
          const x=side*(width/2-0.19);
          box(x,0.57,z,0.27,1.1,step,post);
          box(x,0.19,z,0.31,0.21,step,0x70675b);
          box(x,3.86,z,0.3,0.46,step,post);
          box(x,2.37,z,0.035,2.49,step,null);
          for(const y of [1.13,3.1,3.6]) box(x,y,z,0.17,0.078,step,dark);
          const divisions=Math.max(2,Math.round(step/1.14));
          for(let j=1;j<divisions;j++) box(x,2.36,lo+step*(i+j/divisions),0.12,2.46,0.06,dark);
          box(x,2.04,lo+step*i,0.41,4.08,0.39,post);
          if(i===count-1) box(x,2.04,hi,0.43,4.08,0.42,post);
        }
      }
    }
  }
  const cube=geo(new THREE.BoxGeometry());
  const masonry=new THREE.InstancedMesh(cube,mat(new THREE.MeshStandardMaterial({roughness:0.81})),solid.length);
  solid.forEach(([matrix,color],i)=>{
    masonry.setMatrixAt(i,matrix);
    masonry.setColorAt(i,new THREE.Color(color));
  });
  const glass=new THREE.InstancedMesh(cube,mat(new THREE.MeshStandardMaterial({
    color:0x4b6566,opacity:0.38,transparent:true,depthWrite:false,roughness:0.21,
  })),panes.length);
  panes.forEach((matrix,i)=>glass.setMatrixAt(i,matrix));
  masonry.castShadow=masonry.receiveShadow=true;
  group.add(masonry,glass);
  return group;
}
