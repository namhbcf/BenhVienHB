import * as THREE from 'three';
import { HOSPITAL_BLOCKS, SKYBRIDGES } from '../data/hospitalData';
import { fieldFootprints, fieldLandmarks } from '../data/fieldFootprints';
import { INTERNAL_EDGES, ROAD_NODES } from '../utils/campusRouting';
import { wallRuns } from './enclosure';

type Point = {x:number; z:number};
type Stroke = {from:Point; to:Point; width:number};

function roadWidth(a:string,b:string) {
  const ids = a+' '+b;
  if (/b9_shelter|b9_east /.test(ids)) return 3.8;
  if (/b9_west_turn ave4|b18_end b9_west|ave4_c b9_east|b9_east_turn ave4/.test(ids)) return 6;
  if (/b9_|c14_/.test(ids)) return 4.8;
  if (/ccl_|g1_|g2_/.test(ids)) return 10.4;
  if (a.startsWith('hon_non_bo') && b.startsWith('hon_non_bo')) return 5.2;
  if (/corr_st_ct/.test(ids)) return 2.8;
  if (/ave3_w1 ave4_w1/.test(ids)) return 4.4;
  if (/corr_b7_b5|corr_pko|b18_|b8_|b15_|mri_/.test(ids)) return 5.4;
  if (/hon_non_bo/.test(ids)) return 6.4;
  if (/ave3/.test(ids)) return 4.6;
  if (/ave2/.test(ids)) return 6.2;
  if (/ave1/.test(ids)) return 7.6;
  if (/ring|thd_/.test(ids)) return 6.8;
  return 6;
}

const nodes = new Map(ROAD_NODES.map(n => [n.id,n]));
export const campusStreets: Stroke[] = INTERNAL_EDGES.map(([a,b]) => ({
  from:nodes.get(a)!, to:nodes.get(b)!, width:roadWidth(a,b),
}));
campusStreets.push({from:{x:-5,z:72},to:{x:-5,z:60.8},width:6.6});

// Create one continuous surface in world coordinates. Avoid coplanar strips at
// junctions, and keep the whole driveway aligned with the navigation paths.
export function makeCampusGround(
  trees: readonly (readonly [number,number,number,number,string])[],
  anisotropy:number, software:boolean,
) {
  const size=software?2048:3072;
  const scale=size/216;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d')!;
  ctx.scale(scale,scale);
  ctx.translate(105,108);
  ctx.beginPath();
  ctx.moveTo(-102,106.5);
  for(const [,,x,z] of wallRuns) ctx.lineTo(x,z);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle='#979794';
  ctx.fillRect(-105,-108,216,216);
  // Expansion joints, worn paving at the front and the service court.
  ctx.lineWidth=0.045;
  ctx.strokeStyle='rgba(42,47,49,.19)';
  ctx.beginPath();
  for(let i=-108;i<113;i+=3.6) {
    ctx.moveTo(-105,i);ctx.lineTo(111,i);
    ctx.moveTo(i,-108);ctx.lineTo(i,108);
  }
  ctx.stroke();
  const route=(path:Stroke,extra:number,color:string)=>{
    const {from,to,width}=path;
    ctx.lineCap='round';
    ctx.beginPath();
    ctx.moveTo(from.x,from.z);
    ctx.lineTo(to.x,to.z);
    ctx.lineWidth=width+extra;
    ctx.strokeStyle=color;
    ctx.stroke();
  };
  for(const line of campusStreets) route(line,0.48,'#888b88');
  for(const line of campusStreets) route(line,0.25,'#b7b9b6');
  for(const line of campusStreets) route(line,0,'#716f6b');
  // Resurfaced dark approach between the A2 work site and B3 (155307 00:09).
  route({from:{x:-33.82,z:68},to:{x:-33.7,z:47},width:5.95},0,'#51575a');
  // Soft ambient occlusion under real footprints, including the jogs in B7/B8.
  // Software WebGL has no shadow map, so approximate the offset of daylight here.
  for(const b of [...HOSPITAL_BLOCKS,...fieldLandmarks]){
    const yaw='angleDeg' in b ? THREE.MathUtils.degToRad(b.angleDeg??0):0;
    const points=fieldFootprints[b.id] ?? [[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>[
      b.x+Math.cos(yaw)*u*b.w/2-Math.sin(yaw)*v*b.d/2,
      b.z+Math.sin(yaw)*u*b.w/2+Math.cos(yaw)*v*b.d/2,
    ]);
    const h='height' in b?b.height:b.floors*3.55;
    const outline=new Path2D();
    for(const [x,z] of points) outline.lineTo(x,z);
    outline.closePath();
    ctx.save();
    ctx.fillStyle='rgba(29,36,43,0.38)';
    ctx.shadowColor='rgba(25,31,36,0.78)';
    ctx.shadowBlur=1.15*scale;
    ctx.fill(outline);
    if(software){
      ctx.shadowColor='rgba(15,26,39,0.59)';
      ctx.shadowOffsetX=scale*h*0.22;
      ctx.shadowOffsetY=-scale*h*0.26;
      ctx.shadowBlur=scale*(0.38+h*0.06);
      ctx.fill(outline);
    }
    ctx.restore();
  }
  for(const br of SKYBRIDGES) route(br,0.8,'rgba(24,33,43,.17)');
  for(const [x,,z,s] of trees){
    const g=ctx.createRadialGradient(x,z,0,x,z,2.7*s);
    g.addColorStop(0,'rgba(15,28,23,.49)');
    g.addColorStop(0.64,'rgba(21,38,32,.24)');
    g.addColorStop(1,'rgba(32,43,35,0)');
    ctx.fillStyle=g;
    ctx.fillRect(x-3*s,z-3*s,6*s,6*s);
  }
  // Tile small grain maps instead of reading back a full GPU canvas.
  let state=237;
  const noise=document.createElement('canvas');
  noise.width=noise.height=256;
  const n=noise.getContext('2d')!;
  const pixels=n.createImageData(256,256);
  for(let i=0;i<pixels.data.length;i+=4){
    state=(Math.imul(state,1664525)+1013904223)>>>0;
    pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=state>>>24;
    pixels.data[i+3]=255;
  }
  n.putImageData(pixels,0,0);
  ctx.resetTransform();
  ctx.globalCompositeOperation='overlay';
  ctx.fillStyle=ctx.createPattern(noise,'repeat')!;
  ctx.globalAlpha=0.068;
  ctx.fillRect(0,0,size,size);
  ctx.scale(9,9);
  ctx.globalAlpha=0.045;
  ctx.fillRect(0,0,size/9,size/9);
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.anisotropy=anisotropy;
  return texture;
}
