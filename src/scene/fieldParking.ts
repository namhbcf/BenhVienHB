import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as THREE from 'three';
import { getBlockById } from '../data/hospitalData';

// Local +X points towards the aisle for cars, into the building for B18.
export function buildFieldParking(
  geometry: <T extends THREE.BufferGeometry>(g: T) => T,
  material: <T extends THREE.Material>(m: T) => T,
  greenery?: THREE.Group,
) {
  const root = new THREE.Group();
  const frame = new THREE.Object3D();
  const part = new THREE.Object3D();
  type Piece = [THREE.Matrix4, number];
  const shadows: Piece[] = [];
  const boxes: Piece[] = [], wheels: Piece[] = [], shrubs: Piece[] = [], globes: Piece[] = [];
  function oval(parts: Piece[],x:number,y:number,z:number,w:number,h:number,d:number,color:number) {
    part.position.set(x,y,z);
    part.rotation.set(0,0,0);
    part.scale.set(w,h,d);
    part.updateMatrix();
    parts.push([frame.matrix.clone().multiply(part.matrix),color]);
  }
  function origin(x: number, z: number, yaw: number) {
    frame.position.set(x, 0.16, z);
    frame.rotation.y = yaw;
    frame.updateMatrix();
  }
  function box(x:number,y:number,z:number,w:number,h:number,d:number,color:number,tilt=0,round=false) {
    part.position.set(x,y,z);
    part.scale.set(w,h,d);
    part.rotation.set(round ? Math.PI/2 : 0,0,tilt);
    part.updateMatrix();
    (round ? wheels : boxes).push([frame.matrix.clone().multiply(part.matrix),color]);
  }
  const steel=0x526268, glass=0x263d49, white=0xedece3, rubber=0x202326;
  // 154021, 00:17–00:40. Follow the skewed western edge of the Blender footprint.
  origin(-67.78,-26.685,0.05765);
  box(-0.1,7.32,0,0.36,0.22,25,white);
  box(-1.38,3.28,2.65,2.85,0.09,18.9,0x536766,0.105);
  box(-2.79,3.09,2.65,0.12,0.18,18.95,0x38594e);
  for(let z=-6.8;z<=12;z+=0.3) box(-1.38,3.34,z,2.85,0.04,0.04,0x769084,0.105);
  for(let i=0;i<4;i++){
    const z=-8+i*5.2;
    const sill=i===1 ? 1.85 : i===3 ? 2.4 : 0.32;
    box(-0.09,1.64,z,0.22,3.14,3.98,glass);
    for(let k=-2;k<=2;k++) box(-0.23,1.44,z+k*0.94,0.07,2.56,0.06,white);
    box(-0.23,0.87,z,0.07,0.06,3.84,white);
    box(-0.28,(3.13+sill)/2,z,0.09,3.13-sill,3.84,0x709b88);
    for(let y=sill;y<3.12;y+=0.085) box(-0.33,y,z,0.025,0.018,3.84,0x456959);
    box(-0.34,sill,z,0.06,0.075,3.9,steel);
    for(const side of [-1,1]) box(-0.19,1.56,z+side*2,0.44,3.14,0.19,white);
    if(i===0) {
      for(let j=0;j<5;j++) box(-0.5-j*0.32,0.35-j*0.07,z-0.75,0.34,0.7-j*0.14,6.7,0x96594e);
    } else {
      box(-0.6,0.09,z,0.92,0.18,4.04,0xb1afab);
    }
    box(-0.11,5.82,z,0.24,1.94,3.86,white);
    for(let j=0;j<5;j++) {
      const pane=z+(j-2)*0.74;
      box(-0.25,5.63,pane,0.06,1.35,0.67,(j+i)%4===0?0xb9c8bf:0x476267);
      box(-0.25,6.49,pane,0.06,0.26,0.67,glass);
    }
    box(-0.22,4.85,z,0.52,0.1,4,white);
  }
  // Recessed stair beside the red flight; white scooter by the open bay.
  box(-0.37,1.68,-5.4,0.18,2.95,1.55,0x514d46);
  for(let i=0;i<5;i++) box(-0.6-i*0.31,0.33-i*0.065,-5.4,0.34,0.66-i*0.13,1.6,0xaaa8a4);
  for(const z of [-6.23,-4.57]) box(-0.48,1.64,z,0.22,3.1,0.17,0x739e90);
  for(let z=-11.7;z<12;z+=0.58) box(-2.48,0.006,z,0.17,0.018,0.052,steel);
  for(const x of [-2.45,-1.23]) box(x,0.23,7.8,0.46,0.16,0.46,rubber,0,true);
  box(-1.8,0.44,7.8,1.31,0.33,0.47,white);
  box(-1.56,0.68,7.8,0.87,0.17,0.46,rubber);
  box(-2.35,0.72,7.8,0.24,0.66,0.43,white,0.24);
  box(-2.28,1.04,7.8,0.11,0.09,0.69,rubber);
  for(let i=1;i<=4;i++){
    const z=-10.6+i*5.2;
    box(-1.39,3,z,2.84,0.08,0.08,steel);
    box(-1.12,2.66,z,2.4,0.075,0.08,steel,-0.305);
    if(i===1) continue;
    box(-0.62,0.29,z,0.82,0.58,0.86,0xb1aba0);
    oval(shrubs,-0.62,0.78,z,0.75,0.62,0.74,0x477641);
  }

  const shells:Piece[]=[];
  const paint=[0xe7e7df,0x252b33,0x90989c,0xf3f1eb,0x384b63,0x842e29,0xd7d7d3];
  function car(n:number,z:number){
    oval(shadows,0,0.001,z,5.5,0.01,2.58,0x272d33);
    const color=paint[n%paint.length], h=n%3===0?0.72:0.55;
    oval(shells,0,0.64,z,4.48,0.74,1.84,color);
    box(2.24,0.7,z,0.05,0.064,1.28,0xadb3b7);
    box(-2.24,0.7,z,0.05,0.06,1.14,0x9ea6ac);
    box(-2.14,0.94,z,0.19,0.09,1.5,color);
    box(-0.26,1+h/2,z,2.56,h,1.7,glass);
    oval(shells,-0.26,1+h,z,2.64,0.12,1.77,color);
    box(1.19,1+h/2,z,0.1,Math.hypot(h,0.42),1.7,glass,Math.atan2(0.42,h));
    box(1.2,1+h/4,z,0.37,h/2,1.67,glass);
    box(-1.69,1+h/2,z,0.08,h*1.12,1.69,glass,-0.45);
    box(-1.63,1+h/4,z,0.21,h/2,1.64,glass);
    box(-2.24,0.48,z,0.08,0.17,0.51,white);
    box(-2.24,0.33,z,0.12,0.13,1.72,rubber);
    box(2.24,0.33,z,0.12,0.13,1.72,rubber);
    box(2.25,0.61,z,0.06,0.41,0.95,rubber);
    box(2.29,0.48,z,0.04,0.15,0.49,white);
    for(const s of [-1,1]){
      box(0.03,0.72,z+s*0.923,0.018,0.49,0.016,0x656566);
      box(-1.67,1+h/2,z+s*0.845,0.14,h*1.16,0.06,color,-0.45);
      box(1.19,1+h/2,z+s*0.845,0.105,Math.hypot(h,0.42),0.06,color,Math.atan2(0.42,h));
      box(2.25,0.82,z+s*0.68,0.06,0.18,0.42,0xfff7d7);
      box(-2.25,0.8,z+s*0.68,0.05,0.2,0.42,0xab2824);
      box(-0.32,1+h/2,z+s*0.855,0.1,h,0.035,rubber);
      for (const x of [-1.43,0.88]) box(x,1+h/2,z+s*0.85,0.11,h,0.045,color);
      for (const x of [-1.19,-0.1]) box(x,0.92,z+s*0.926,0.21,0.045,0.033,steel);
      box(0,0.38,z+s*0.923,2.23,0.13,0.034,rubber);
      box(0.92,1.05,z+s*0.96,0.22,0.12,0.22,color);
      for(const x of [-1.42,1.42]){
        box(x,0.35,z+s*0.87,0.7,0.22,0.7,rubber,0,true);
        box(x,0.35,z+s*0.99,0.42,0.04,0.42,0xadb2b4,0,true);
      }
    }
  }
  // Estimated bay pitch. Break rows at junctions and staff motorcycle entrances.
  function row(x:number,z:number,yaw:number,count:number,covered:boolean,seed:number,pitch=2.72){
    origin(x,z,yaw);
    const length=count*pitch;
    if(covered){
      for(let i=0;i<count;i++) oval(shadows,0,0.003,(i+0.5)*pitch-length/2,6.4,0.012,4.2,0x393b3d);
      box(0,2.94,0,5.6,0.1,length,0x485454,0.068);
      for(let j=0;j<length;j+=0.32) box(0,3.01,j-length/2,5.6,0.045,0.045,0x687471,0.068);
      for(const side of [-1,1]) box(side*2.71,2.83+side*0.18,0,0.14,0.18,length,steel);
    }
    for(let i=0;i<=count;i++){
      const offset=i*pitch-length/2;
      box(0,0.012,offset,5.05,0.024,0.07,0xe5c463);
      if(covered && (i%2===0 || i===count)){
        for(const side of [-1,1]){
          box(side*2.54,1.39+side*0.085,offset,0.1,2.78+side*0.17,0.1,steel);
          box(side*2.14,2.29,offset,0.09,1.15,0.08,steel,-side*0.77);
        }
        box(0,2.69,offset,5.35,0.11,0.1,steel);
        box(0,2.78,offset,0.1,0.29,0.1,steel);
      }
      if(i<count && (i+seed)%11!==7) car(i+seed,offset+pitch/2);
    }
  }
  // 155307 08:12–08:41: uncovered end, long roof, opening at the junction.
  row(-79.95,-39.8,0.056,1,false,5);
  row(-79.19,-26.14,0.056,9,true,0);
  row(-86.85,-1.75,0,4,true,4);
  row(-86.85,6.41,0,2,false,1);
  row(-86.85,14.57,0,4,true,3);
  origin(-89.53,6.4,0);
  for(const y of [0.45,0.75]) box(0,y,0,0.12,0.12,27,0x92332b);
  for(let z=-13;z<=13;z+=3.25) box(0,0.42,z,0.17,0.84,0.14,steel);

  // 154021 00:46–01:05: planted beds flank the B8 door, with a white SUV.
  // Narrow charcoal surround and tall stair glazing shown at 00:52.
  origin(-73.35,2.36,0.041);
  const granite=0x393d42;
  box(-0.13,10.14,0,0.34,13.5,3.46,granite);
  for(let r=0;r<10;r++){
    for(let c=-1;c<=1;c++) box(-0.32,4.05+r*1.28,c*1.1,0.055,1.19,1.02,r%3===0?0x46515e:0x68727d);
  }
  box(-1.39,3.79,0,2.98,0.91,4.86,granite);
  for(const side of [-1,1]) box(-2.51,1.72,side*2.1,0.61,3.44,0.65,granite);
  box(-0.22,1.8,0,0.47,3.18,3.86,0x303a40);
  for(let i=-2;i<=2;i++) box(-0.49,1.76,i*0.88,0.065,3.05,0.065,white);
  box(-0.5,2.68,0,0.08,0.07,3.59,white);
  for(let i=0;i<3;i++) box(-1.17-i*0.43,0.22-i*0.073,0,1.38,0.44-i*0.146,3.52,0x858381);
  origin(-76.73,6.19,0.025);
  car(3,0);
  origin(0,0,0);
  for(const [cx,cz,w,d] of [[-75.17,-2.59,3.45,3.92],[-75.36,10.31,5.46,5.57]]){
    box(cx,0.055,cz,w,0.12,d,0x798556);
    for(let j=0;j<Math.round(d/0.43);j++){
      oval(shrubs,cx-w/2+0.14,0.31,cz-d/2+0.28+j*0.43,0.67,0.55,0.73,j%2?0x69932c:0x749d32);
    }
    for(let j=0;j<5;j++){
      oval(shrubs,cx-0.41+Math.sin(j*5)*0.4,0.72,cz+(j-2)*(d-1.3)/4,1.29,1.31,1.29,j%2?0x376730:0x477432);
    }
    const x=cx-0.58;
    box(x,1.32,cz,0.11,2.64,0.11,0x343635);
    box(x,2.42,cz,0.095,0.1,1.07,0x343635);
    for(const dz of [-0.49,0,0.49]) oval(globes,x,dz===0?2.81:2.64,cz+dz,0.39,0.42,0.39,0xf8f5e5);
  }
  // 154021 01:36–01:59. The gap at the end of the ramp opens into two ranks.
  row(-61.98,26.12,Math.PI/2+0.015,4,true,2);
  row(-51.45,26.27,Math.PI/2+0.015,3,true,6);
  row(-60.73,34.33,-Math.PI/2+0.015,5,true,3);
  // Open corrugated gate leaves at the service lane west of No. 15.
  for(const [x,z,yaw] of [[-95.45,37.68,-0.18],[-87.42,37.68,0.13]]){
    origin(x,z,yaw);
    box(0,1.38,0,0.1,2.7,3.56,0x97999a);
    for(let k=0;k<25;k++) box(0,1.38,-1.68+k*0.14,0.13,2.62,0.035,0xb3b5b6);
    for(const side of [-1,1]){
      box(0,1.38,side*1.77,0.16,2.82,0.12,0x533d37);
      box(0,1.38+side*1.34,0,0.16,0.13,3.63,0x533d37);
    }
  }
  // B8 main entrance facing the parking aisle. Follow the angle of its south wall.
  origin(-48.58,11.82,0.04);
  box(0,4.39,1.88,17,1.02,3.97,granite);
  for(const x of [-8,-2.86,2.86,8]) box(x,2,3.38,0.73,4,0.74,granite);
  for (let f=0;f<3;f++) {
    const y=6.4+f*3.45;
    box(0,y,0.03,11.34,2.62,0.32,0x475358);
    for(let j=-6;j<=6;j++) box(j*0.93,y,0.21,0.06,2.65,0.1,0x97999b);
    box(0,y+0.51,0.21,11.33,0.072,0.11,0xa6a7a4);
    box(0,y-1.43,0.04,11.67,0.24,0.62,0xc5c6c1);
  }
  box(0,2.05,0.23,15.68,3.84,0.52,glass);
  for(let i=-7;i<=7;i++) box(i,2.05,0.55,0.08,3.84,0.07,steel);
  for(let i=0;i<5;i++) box(0,0.35-i*0.07,2+i*0.36,5,0.7-i*0.14,0.44,0x994d43);
  box(0,0.34,0.92,5,0.68,1.79,0x854738);
  for(const side of [-1,1]){
    box(side*5.41,0.37,3.42,4.36,0.74,0.78,granite);
    for(let k=0;k<8;k++) oval(shrubs,side*(3.56+k*0.52),0.92,3.42,0.7,0.58,0.7,0x54782d);
  }
  // Staff and visitor bays. Leave the side entrances and central aisle clear.
  const pko = getBlockById('PKO')!;
  for (const side of [-1,1]) {
    row(pko.x, pko.z+side*5.35, side*Math.PI/2, 10, true, side<0?3:6, 2.5);
  }
  // B9/C14, 153356 00:06, 01:31 and 05:53. Break at the west approach.
  row(-46.98,-60, -Math.PI/2, 5, true, 5);
  row(-46.8,-69.2, Math.PI/2, 5, true, 3);
  // C14 porch and end bay, 05:45. Keep the east-west lane open.
  origin(-60.29,-79.61,0.03);
  car(5,0);
  origin(-62.06,-74.29,0);
  box(0,0.39,0,0.52,0.78,0.53,0xd39a19);
  box(0,0.81,0,0.58,0.09,0.59,0xf2b72a);
  row(-72.5,-84.3,-Math.PI/2,4,true,1);
  row(-37.93,-68.4,Math.PI,2,false,4);
  row(-71.7,-55.02,-Math.PI/2,5,false,0);
  // Service plant at 02:05 and 02:48. Water tank with rolled steel bands.
  origin(-28.3,-84.33,0);
  const tank: Piece[]=[];
  oval(tank,0,2.35,0,1.61,4.7,1.61,0xa9aaa5);
  for(let k=0;k<12;k++) oval(tank,0,0.27+k*0.39,0,1.67,0.066,1.67,0x787d7b);
  oval(tank,0,4.74,0,0.74,0.14,0.74,0x727c81);
  origin(4,-84.12,0);
  box(0,1.41,0,5.96,2.42,0.23,0x31ac99);
  box(0,0.18,0,6.05,0.26,0.26,0x252c2b);
  for(const x of [-2.18,-0.73,0.73,2.18]){
    box(x,1.41,0.12,1.25,2.14,0.04,0x234843);
    for(let j=0;j<22;j++) box(x,0.38+j*0.097,0.15,1.26,0.043,0.06,0x4abbaa);
    for(let j=0;j<4;j++) box(x,0.82+j*0.49,0.15,1.3,0.14,0.07,0x35ae9a);
  }
  // Motorcycles alongside B9, between the rear turn and the parking aisle.
  origin(30.5,-68,Math.PI);
  box(0,2.71,0,3.42,0.1,13.35,0x52645e,0.073);
  for(const z of [-6.55,-3.27,0,3.27,6.55]){
    box(-1.45,1.29,z,0.1,2.58,0.11,steel);
    box(0,2.53,z,3.28,0.12,0.1,steel,0.073);
    box(-0.58,2.12,z,1.84,0.08,0.08,steel,0.45);
  }
  for(let k=0;k<15;k++){
    if(k===6 || k===12) continue;
    const z=(k-7)*0.86;
    for(const x of [-0.58,0.58]) box(x,0.26,z,0.51,0.14,0.51,rubber,0,true);
    box(0,0.46,z,1.48,0.37,0.45,paint[k%paint.length]);
    box(-0.21,0.69,z,0.92,0.14,0.42,rubber);
    box(0.52,0.72,z,0.21,0.59,0.4,steel,0.21);
    box(0.46,1,z,0.11,0.09,0.65,rubber);
    box(0.61,0.93,z,0.11,0.13,0.21,white);
  }
  // Eastern lane, 154021 04:44, 05:38 and 07:42.
  row(41.9,-55.25,-Math.PI/2,4,false,1);
  row(55.2,-55.12,-Math.PI/2,4,false,5);
  row(83.9,-41.6,-Math.PI/2+0.018,4,false,6);
  row(98.7,-41.87,-Math.PI/2+0.018,5,true,4);
  row(68.84,-3.1,0,5,false,2);
  row(68.84,9.4,0,3,false,4);
  row(52.4,11.5,-Math.PI/2+0.018,4,false,1);
  // Frontage between the pharmacy and the visitor motorbike shed.
  row(48.7,89.36,-Math.PI/2-0.034,7,true,0);
  row(27.9,89.05,Math.PI/2,3,false,2);
  row(82.6,4.4,Math.PI,7,false,1);
  row(82.6,36,Math.PI,11,true,5);
  row(82.6,64,Math.PI,5,false,2);
  // Short bays on either side of the blood donation entrance.
  row(-40.0,90.1,Math.PI/2,2,false,6);
  row(-51.4,90.1,Math.PI/2,2,false,3);
  origin(35.8,37.36,0);
  for(const x of [-2.88,2.83]){
    box(x,0.41,0,0.64,0.73,0.67,0x786a55);
    for(let j=0;j<5;j++) oval(shrubs,x+0.19*Math.sin(j*4),0.89+j*0.16,0.13*Math.cos(j*4),0.72,0.58,0.63,j%2?0x426539:0x648244);
  }
  // Refine the field meshes where the source has flat or blank entrance walls.
  // B6, 154021 04:28 and 05:03. Recessed double-height bronze entry.
  origin(38.65,7.7,0.018);
  box(0,3.85,0.26,10.62,7.4,0.56,0x344248);
  for(let j=-6;j<=6;j++) box(j*0.86,3.84,0.6,0.073,7.43,0.12,white);
  for(const y of [2.93,3.75,4.12,6.84]) box(0,y,0.6,10.52,0.1,0.11,white);
  box(0,7.31,1.84,12.4,0.09,3.76,0xd5cec3);
  for(const x of [-3.5,0,3.5]) box(x,7.24,2.7,0.24,0.04,0.24,0x494843);
  for(const x of [-2.65,2.65]) box(x,3.89,0.71,0.56,7.42,0.24,0xc9a879);
  box(0,7.83,1.82,12.93,0.98,3.93,granite);
  for(const side of [-1,1]){
    box(side*6.04,3.76,3.22,0.84,7.52,0.89,granite);
    box(side*5.48,3.74,0.5,0.56,7.48,1.05,0xd8b58a);
  }
  for(let j=0;j<5;j++) box(0,0.39-j*0.078,1.42+j*0.37,9.1,0.78-j*0.156,1.42,0x763934);
  origin(63.05,-2.68,0.018);
  box(1.46,3.62,0,3.23,0.72,5.85,granite);
  box(0.37,1.81,0,0.79,3.46,4.42,glass);
  for(const side of [-1,1]) box(2.72,1.72,side*2.54,0.54,3.44,0.64,granite);
  for(let j=0;j<3;j++) box(1.16+j*0.41,0.25-j*0.08,0,0.91,0.5-j*0.16,4,0x874b43);

  // B12 service facade, green fascia and corrugated apron above the loading door.
  origin(92.2,-48.26,0.018);
  box(0,5.16,0.21,31.34,0.33,0.46,0x344e46);
  box(3.02,1.87,0.17,4.93,3.74,0.41,0x2b3436);
  for(let j=0;j<11;j++) box(3.02,3.1+j*0.081,0.4,4.91,0.07,0.12,0x939f9d);
  for(const x of [0.41,5.62]) box(x,1.93,0.29,0.26,3.86,0.42,white);
  box(3.02,4.17,1.04,5.76,0.13,2.26,0x4d685d,0.1);
  for(let j=0;j<21;j++) box(0.28+j*0.27,4.25,1.04,0.056,0.055,2.26,0x718578,0.1);
  for(const x of [-11.3,-6.2,-2.7]){
    box(x,2.55,0.16,1.41,1.51,0.34,0x485554);
    for(let j=-4;j<=4;j++) box(x+j*0.16,2.55,0.35,0.04,1.52,0.05,0x8d9995);
    box(x,1.76,0.21,1.58,0.11,0.5,0xb8bdb9);
  }
  for (const y of [4.41,4.67]) box(-8,y,0.21,15,0.051,0.12,0x747772);
  // B3 glazing and low stone steps flank the central drop-off.
  origin(-5.17,53.85,0.008);
  box(0,2.37,0.41,12.47,4.43,0.86,0x344249);
  for(let i=-7;i<=7;i++) box(i*0.86,2.39,0.88,0.068,4.49,0.11,0x828782);
  for(const y of [1.12,3.21,3.86]) box(0,y,0.88,12.5,0.073,0.15,0x909a99);
  for(let i=0;i<3;i++) box(0,0.24-i*0.08,1.39+i*0.39,12.02,0.48-i*0.16,1,0x746d63);
  // V3 02:39–02:42. Ribbon windows, recessed glazing and full-height fins.
  for (let k=-3;k<=3;k++) {
    const x=k*6.44;
    box(x,11.85,0.12,5.82,1.29,0.34,0x465359);
    for(let j=-3;j<=3;j++) box(x+j*0.93,11.85,0.32,0.071,1.36,0.1,0xa9aeac);
    if(Math.abs(k)<2) continue;
    box(x,4.93,0.12,5.91,9.39,0.31,0x48575c);
    for(let j=-3;j<=3;j++) box(x+j*0.92,4.94,0.29,0.083,9.4,0.12,0x7f8989);
    for(const y of [1.36,3.35,4.36,7.82,8.33]) box(x,y,0.39,5.98,0.15,0.11,0xb7b7b2);
    box(x,4.01,0.38,6.11,0.87,0.75,0x939593);
    box(x,9.66,0.47,6.15,0.28,1.08,0xafada4);
  }
  for(let j=0;j<8;j++){
    const x=(j-3.5)*6.44;
    box(x,8.57,0.56,0.61,17.13,1.36,0xdbd8ce);
    box(x,17.19,0.56,0.76,0.16,1.52,0xbab9b4);
  }
  box(0,7.15,0.19,18.7,4.31,0.41,0x39484e);
  for(let j=-9;j<=9;j++) box(j,7.16,0.5,0.084,4.32,0.13,0x8d9494);
  box(0,6.01,6.99,11,1.64,0.36,0x303537);
  // Entry to A5 behind the portico, visible at the end of the B3 gallery.
  origin(44.4,41.2,-0.004);
  box(-0.15,3.41,0,0.4,5.53,8.94,0x394549);
  for(let j=-4;j<=4;j++) box(-0.42,3.54,j,0.09,5.38,0.07,0xa8a89c);
  for(const y of [2.15,4.5,5.26]) box(-0.41,y,0,0.11,0.06,8.9,0xbfbfb5);
  // A1 external stair behind the front block, visible from the parking lane.
  origin(70,61.5,-0.006);
  for(let k=0;k<18;k++){
    const y=0.16+k*0.191,z=k*0.29-2.7;
    box(1.08,y,z,1.98,0.17,0.302,0x595b59);
    if(k%2===0) box(1.97,y+0.51,z,0.044,1.04,0.05,steel);
  }
  const rail = new THREE.Matrix4().makeRotationX(-0.582)
    .scale(new THREE.Vector3(0.07,0.08,6.12)).setPosition(1.97,2.78,-0.24);
  boxes.push([frame.matrix.clone().multiply(rail),steel]);
  box(1.09,3.51,3.14,2.01,0.23,1.64,0x5e6464);
  for(const z of [2.86,3.76]) box(1.94,1.73,z,0.13,3.46,0.13,steel);
  // Clipped hedging and cypress trees between B9 and the service buildings.
  origin(0,0,0);
  for(const x of [-31,-25,-19,-13,-7,-1,5,11,17,22]){
    box(x,0.09,-73.66,4.7,0.16,1.61,0x825942);
    box(x,0.18,-73.66,4.51,0.05,1.42,0x667344);
    for(let i=-1;i<=1;i++) oval(shrubs,x+i*1.42,0.86,-73.66,1.7,1.46,1.45,0x3d6330);
  }
  box(-10,0.046,-81.99,60,0.14,2.48,0x65734c);
  for(const x of [-35.8,-32.6,-25.4,-17,-9.3,-4.6,1,7.6,13.4,20.2]){
    oval(shrubs,x,0.42,-81.56,0.14,0.84,0.14,0x69543c);
    for(let j=0;j<4;j++) oval(shrubs,x,1.23+j*0.77,-81.56,1.86-j*0.42,2.54,1.67-j*0.35,j%2?0x335331:0x294929);
  }
  for(const x of [-23,-16,8,15]){
    box(x,0.19,-51.54,5.47,0.34,1.68,0x844631);
    box(x,0.37,-51.54,5.21,0.035,1.53,0x628743);
    for(let k=-1;k<=1;k++) oval(shrubs,x+k*1.62,1.01,-51.54,1.67,1.57,1.54,0x496d30);
  }
  // Low service enclosures above the stair cores, set back from the parapets.
  for(const [x,y,z,w,d,yaw] of [
    [-15.2,16.97,39,9,5,0.008],[-46.2,18.62,0.8,6,4.9,0.04],
    [39.8,18.62,-2.6,7.3,5.1,0.018],[-2.4,18.92,-27.9,8.1,4.9,0.022],
    [53.8,15.89,63.5,5.1,4.2,-0.005],
  ]){
    origin(x,z,yaw);
    box(0,y+0.47,0,w,1.32,d,0xb7b9b6);
    box(0,y+1.18,0,w+0.46,0.19,d+0.44,0x939898);
    for(let k=-2;k<=2;k++) box(k*0.55,y+0.58,d/2+0.05,0.46,0.59,0.11,0x525a58);
  }
  // Rock garden at the roundabout (155307 02:39–02:55), not a pool.
  origin(-5,80,0);
  const rocks: Piece[]=[];
  const rock=(x:number,y:number,z:number,w:number,h:number,d:number,c:number,tilt:number)=>{
    part.position.set(x,y,z);
    part.rotation.set(tilt*0.42,tilt*2,tilt);
    part.scale.set(w,h,d);
    part.updateMatrix();
    rocks.push([frame.matrix.clone().multiply(part.matrix),c]);
  };
  const stone=[0x716d64,0x625f58,0x777970,0x55564e];
  for(let i=0;i<33;i++){
    const a=i*2*Math.PI/33;
    const r=5.24+0.23*Math.sin(i*4.7);
    rock(Math.cos(a)*r,0.22,Math.sin(a)*r,1.36,0.66+0.21*Math.cos(i*2),1.03,stone[i%4],0.3*Math.sin(i*9));
  }
  for(let i=0;i<4;i++){
    const x=[0,1.28,-1.21,-1.71][i],z=[0.15,-0.62,0.97,-1.21][i];
    const count=[7,4,3,4][i];
    for(let j=0;j<count;j++){
      const w=(1-j/count*0.58)*(i?1.85:2.63);
      rock(x+Math.cos(j*3.2)*0.22,0.56+j*0.62,z,w,1.31,w*0.8,stone[(j+i)%4],Math.sin(i*3+j)*0.39);
    }
  }
  for(let i=0;i<19;i++){
    const a=i*2.399, r=2.1+i%4*0.74;
    const h=0.74+0.45*(i%3);
    oval(shrubs,Math.cos(a)*r,h*0.43+0.22,Math.sin(a)*r,1.41,h,1.34,[0x425d2e,0x537635,0x234b2e][i%3]);
    for(let j=0;j<7;j++) {
      const angle=j*2.399;
      oval(shrubs,Math.cos(a)*r+0.49*Math.cos(angle),0.21+h*(0.39+j/12),
        Math.sin(a)*r+0.48*Math.sin(angle),0.59,0.54,0.59,j%2?0x4e7237:0x667f41);
    }
  }
  for(const [x,z] of [[2.6,0.3],[-2.1,-1.65],[1.32,-2.6]]){
    oval(shrubs,x,1.28,z,0.18,2.35,0.18,0x544637);
    for(let j=0;j<16;j++){
      const a=j*Math.PI/8;
      oval(shrubs,x+0.53*Math.cos(a),2+0.31*Math.sin(j*4),z+0.58*Math.sin(a),0.73,0.64,0.71,0x385a32);
    }
  }
  const mat=material(new THREE.MeshStandardMaterial({roughness:0.74}));
  function batch(parts:Piece[],geo:THREE.BufferGeometry){
    const mesh=new THREE.InstancedMesh(geometry(geo),mat,parts.length);
    parts.forEach(([matrix,color],i)=>{
      mesh.setMatrixAt(i,matrix);
      mesh.setColorAt(i,new THREE.Color(color));
    });
    mesh.castShadow=mesh.receiveShadow=true;
    (parts === shrubs && greenery ? greenery : root).add(mesh);
  }
  batch(shells,new RoundedBoxGeometry(1,1,1,1,0.086));
  batch(tank,new THREE.CylinderGeometry(0.5,0.5,1,28));
  batch(rocks,new THREE.DodecahedronGeometry(0.5,0));
  batch(boxes,new THREE.BoxGeometry());
  batch(wheels,new THREE.CylinderGeometry(0.5,0.5,1,16));
  const foliage = new THREE.IcosahedronGeometry(0.5,1);
  const vertices=foliage.getAttribute('position');
  for(let i=0;i<vertices.count;i++){
    const x=vertices.getX(i),y=vertices.getY(i),z=vertices.getZ(i);
    const k=1+0.16*Math.sin(17*x-9*y+11*z);
    vertices.setXYZ(i,x*k,y*k,z*k);
  }
  foliage.computeVertexNormals();
  batch(shrubs,foliage);
  batch(globes,new THREE.SphereGeometry(0.5,12,8));
  // Soft contact beneath tyres, also on software WebGL without a shadow map.
  const shadowMat=material(new THREE.MeshBasicMaterial({
    transparent:true,opacity:0.39,depthWrite:false,
  }));
  const contacts=new THREE.InstancedMesh(geometry(new THREE.SphereGeometry(0.5,16,6)),shadowMat,shadows.length);
  shadows.forEach(([matrix,color],i)=>{
    contacts.setMatrixAt(i,matrix);
    contacts.setColorAt(i,new THREE.Color(color));
  });
  root.add(contacts);
  return root;
}
