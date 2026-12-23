import * as THREE from 'three';
import type { HospitalBlock } from '../data/hospitalData';

// Hand matched to 23 Dec footage. Bay counts and unseen elevations are estimates.
// Colours describe paint in neutral light, before scene lighting and tone mapping.
const finishes: Record<string, [number, number, number]> = {
  // wall, joinery, number of bays
  B9: [0xd8dce0, 0x323539, 10], B7: [0xe0b987, 0xe2ded2, 11],
  B6: [0xe2bd96, 0xe8e6dc, 10], B5: [0xe1e3e5, 0x505459, 8],
  B8: [0xd2d8dd, 0xe1e4e3, 11], B3: [0xd5d2c8, 0x666661, 12],
  B13: [0xcacac5, 0x555754, 4], B12: [0xbec4c5, 0x697072, 4],
  A1: [0xdeddd5, 0x45484b, 6], A2: [0xb8b9b6, 0xe9ece8, 11],
  A5: [0xd7d8d7, 0x414546, 5], B18: [0xd7d4cf, 0x4f5657, 4],
  A6: [0xe5cfaa,0x554c40,7], HM: [0xe3e0d8,0xf4f3ea,5],
  TH: [0xe2e1d8,0xdde3d9,4], BV: [0xe3dccd,0xece5d7,4],
  PCCC: [0xe7dcc4,0x515454,4], B4: [0xe2d0b4,0x4c504e,10],
  CT: [0xc4c8c0,0x313e44,2], ST: [0xd3d1c6,0x434949,3],
  B11: [0xbac5c9,0xe8eae7,4], KD: [0xdad9d0,0x454b51,3],
  'ĐT': [0xe2d8c0,0x685c51,5], TB: [0xd2a554,0x484741,3],
  GAS: [0xc1c4c3,0x4b565d,3], TD: [0x8da7a4,0x435956,3],
  NXNT: [0xb3bac0,0x575e5b,4], XLNT: [0xc3c7c5,0x545966,3],
  B16: [0xd4d5d8, 0xf3f2e9, 6], C14: [0xd8d7d1, 0x744f44, 4],
};

type Dimensions = Pick<HospitalBlock, 'id' | 'w' | 'd' | 'floors'>;
export function buildFieldExterior(
  block: Dimensions, floor: number,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T,
  trackTex: (t: THREE.Texture) => THREE.Texture,
) {
  const { id, w, d } = block;
  const frontRow = ['A6','HM','TH','BV','PCCC'].includes(id);
  const shop = id==='CT' || id==='ST';
  // Count visible bays independently of addressable departments in the directory.
  const floors = id === 'B9' ? 9 : id === 'B5' ? 7 : id === 'B13' ? 2 : block.floors;
  if (id === 'B9' || id === 'B5') floor = 3.45;
  if (!Object.hasOwn(finishes, id)) return;
  const [wall, frame, bays] = finishes[id];
  const root = new THREE.Group();
  root.name = id;
  const height = floor * floors;
  const front = d / 2;
  const bay = w / bays;
  const pale = 0xe1e1dd, stone = 0x484749, sill = 0xaaa9a2;
  const parts: THREE.Matrix4[] = [];
  const shades: number[] = [];
  const transform = new THREE.Object3D();
  const box = (x: number, y: number, z: number, width: number, h: number, depth: number, color: number, tilt = 0) => {
    transform.position.set(x, y, z);
    transform.rotation.x = tilt;
    transform.scale.set(width, h, depth);
    transform.updateMatrix();
    parts.push(transform.matrix.clone());
    shades.push(color);
  };
  const rounded: THREE.Matrix4[] = [];
  const column = (x:number, y:number, z:number, diameter:number, h:number) => {
    rounded.push(new THREE.Matrix4().makeScale(diameter,h,diameter).setPosition(x,y,z));
  };
  const lettering = (text: string, x: number, y: number, z: number, width: number,
    ink = '#a01d23', background = '', side = 0) => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = text.length > 5 ? 72 : 220;
    const ctx = canvas.getContext('2d')!;
    if (background) {
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.fillStyle = ink;
    ctx.font = 'bold ' + canvas.height * 0.87 + 'px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, canvas.height * 0.54, 490);
    const map = trackTex(new THREE.CanvasTexture(canvas));
    map.colorSpace = THREE.SRGBColorSpace;
    const sign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(width, width * canvas.height / 512)),
      trackMat(new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false })));
    sign.position.set(x, y, z);
    sign.rotation.y = side * Math.PI / 2;
    root.add(sign);
  };
  box(0, 0.5 + height / 2, 0, w, height, d, wall);
  box(0, height + 0.52, 0, w + 0.3, 0.16, d + 0.3, sill);
  box(0, height + 0.62, 0, w - 0.4, 0.1, d - 0.4, 0x979998);
  for (const s of [-1, 1]) {
    box(0, height + 0.86, s * (front - 0.09), w, 0.62, 0.2, wall);
    box(s * (w / 2 - 0.1), height + 0.86, 0, 0.2, 0.62, d, wall);
  }
  const glazing = [0x475054, 0x687375, 0x384449, 0x586264, 0x818886];
  const pane = (x: number, y: number, s: number, width: number, h: number, n: number, color: number, trim = frame) => {
    box(x, y, s * (front + 0.04), width + 0.18, h + 0.19, 0.1, trim);
    box(x, y, s * (front + 0.103), width, h, 0.06, color);
    for (let i = 1; i < n; i++) box(x + width * (i / n - 0.5), y, s * (front + 0.16), 0.07, h, 0.08, trim);
    box(x, y + h * 0.23, s * (front + 0.16), width, 0.07, 0.08, trim);
  };
  const ac = (x: number, y: number, s: number) => {
    box(x, y, s * (front + 0.28), 1.02, 0.69, 0.47, 0xc2bfb5);
    for (let j = -2; j <= 2; j++)
      box(x - 0.09, y + j * 0.105, s * (front + 0.53), 0.57 - j * j * 0.05, 0.085, 0.05, 0x494c4b);
  };
  const portico = (x: number, span: number, h: number, reach: number, color: number) => {
    box(x, h, front + reach / 2, span, 0.57, reach, color);
    for (const s of [-1, 1]) box(x + s * (span / 2 - 0.25), h / 2, front + reach - 0.24, 0.48, h, 0.48, color);
    for (let i = 0; i < 3; i++) box(x, 0.1 + i * 0.16, front + 0.8 - i * 0.16, span - 1, 0.18, 1.6 - i * 0.32, 0x777470);
    pane(x, 1.97, 1, Math.min(span - 1, 5), 2.9, 4, 0x283538, 0x323539);
  };

  for (let f = 0; f < floors; f++) {
    const y = 0.5 + (f + 0.51) * floor;
    for (const s of [-1, 1]) {
      for (let b = 0; b < bays; b++) {
        const x = (b + 0.5) * bay - w / 2;
        const glass = glazing[(b + 3 * f + (s + 1)) % glazing.length];
        if (s === 1 && !f && Math.abs(x) < 3 && !['B18','B16','B7'].includes(id)) continue;
        if (id === 'B9' && s === 1 && f < 2 && Math.abs(x) < 8) continue;
        if (frontRow && s === -1 && !f) {
          if (Math.abs(x)>2.15) pane(x,1.97,s,bay*0.63,1.88,3,glass);
        } else if (shop) {
          pane(x,1.96,s,bay-0.18,2.91,3,0x38494b);
        } else if (id === 'B18' && !f && s === 1) {
          box(x, 2.13, front + 0.09, bay - 0.46, 3.5, 0.15, 0x809884);
          for (let j = 0; j < 20; j++) box(x, 0.6 + 0.16 * j, front + 0.18, bay - 0.48, 0.028, 0.05, 0x586f61);
        } else if (id === 'A2') {
          if (s===1) {
            pane(x, y, s, bay - 0.2, floor - 0.18, 3, f ? 0x7e9593 : 0x536769);
            if(!f) box(x,1.27,front+0.17,bay-0.26,1.34,0.075,0x9aafaa);
          } else pane(x,y,s,1.91,1.69,2,glass);
        } else if (id === 'B9') {
          const wide = b % 3 !== 0;
          pane(x, y, s, wide ? bay * 0.89 : 1.5, 1.85, wide ? 6 : 2, glass);
          if (wide && f > 0) ac(x + 1.3, y - 1.65, s);
        } else if (id === 'B7' && f < 2 && s === 1) {
          pane(x, y, s, bay * 0.63, floor - 0.16, 3, 0x504f46, 0x583e30);
          if (b % 2 === 0) ac(x - bay * 0.47, y, s);
        } else if (id === 'B3' && f === floors - 1) {
          pane(x, y - 0.65, s, bay - 0.32, 1.35, 3, 0x515655);
        } else if (id === 'B13') {
          pane(x,y,s,1.73,2.06,2,0x6e736e,0xebece8);
          for(let k=-3;k<=3;k++) box(x+k*0.21,y,s*(front+0.23),0.025,2.06,0.045,0xa4a5a4);
          if(f) box(x,y-1.73,s*(front+0.1),bay-0.06,1.05,0.18,0x98432b);
        } else if (id === 'B16') {
          if (s === 1) pane(x, y, s, 1.45, 1.65, 2, 0x606b65);
        } else {
          pane(x, y, s, bay * (id === 'B6' ? 0.67 : 0.56), 1.85, 3, glass);
          if (id === 'B6' || id === 'A1') box(x, y + 1.17, s * (front + 0.33), bay * 0.76, 0.12, 0.72, sill);
          if (f && (b + f) % 3 === 0 && ['B5','B6','B8'].includes(id)) ac(x + bay * 0.33, y - 1.6, s);
        }
      }
      if (!['B13','B12','B8','B18','B16'].includes(id)) {
        for (const z of [-d * 0.29, d * 0.29]) {
          box(s * (w / 2 + 0.04), y, z, 0.12, 2, 2.4, frame);
          box(s * (w / 2 + 0.11), y, z, 0.05, 1.8, 2.2, glazing[f % 5]);
          box(s * (w / 2 + 0.15), y, z, 0.05, 1.8, 0.08, frame);
        }
      }
    }
  }

  switch (id) {
    case 'B9': // 153356, 01:11 and 04:27. White loggias above double-height entry.
      // V2 08:25: stacked end balconies and a blank rendered stair wall.
      for (let f = 0; f < floors; f++) {
        box(w / 2 + 0.75, 0.58 + f * floor, 0, 1.5, 0.23, 4.75, pale);
        box(w / 2 + 1.46, 1.18 + f * floor, 0, 0.14, 1.18, 4.75, wall);
        box(0, 0.68 + f * floor, -front - 0.17, w, 0.14, 0.42, 0x999c9f);
      }
      for (const x of [-w / 2 + 1, -6.3, 6.3, w / 2 - 1]) {
        box(x, height / 2 + 0.6, -front - 0.22, 0.16, height, 0.15, 0x72767a);
      }
      // Broad loggias, continuous teal fascia and a deep two-storey porch.
      for(const side of [-1,1]){
        const cx=side*18.55;
        for(let f=2;f<floors;f++){
          const base=0.5+f*floor;
          box(cx,base,front+0.91,21.9,0.26,2.06,0xbfc5c5);
          box(cx,base+0.53,front+1.91,21.9,1.06,0.18,wall);
          for(const y of [1.12,1.38]) box(cx,base+y,front+1.89,21.9,0.055,0.055,0x777d7e);
          for(let j=0;j<=18;j++) box(cx-10.85+j*1.2,base+1.16,front+1.89,0.035,0.42,0.05,0x6f7576);
          for(const dx of [-10.74,10.74]) box(cx+dx,base+0.56,front+0.94,0.17,1.14,1.88,wall);
        }
        box(cx,4.06,front+0.43,22,0.62,0.93,0x126470);
        box(cx,3.66,front+0.52,22,0.12,1.11,0x16434b);
        for(const dx of [-10.82,10.82]) box(cx+dx,height/2+0.63,front+0.46,0.27,height,0.97,wall);
      }
      box(0,4.06,front+0.24,14.97,7.5,0.55,0x32464e);
      for(let j=-6;j<=6;j++) box(j*1.17,4.06,front+0.55,0.085,7.5,0.13,0x687175);
      for(const y of [2.9,3.8,4.2,6.85]) box(0,y,front+0.55,15,0.11,0.13,0x838a88);
      box(0,7.77,front+1.97,15.54,1.24,4.14,wall);
      for(const x of [-7.16,-3.76,3.76,7.16]) box(x,3.65,front+3.62,0.74,7.3,0.74,wall);
      for(let i=0;i<3;i++) box(0,0.27-i*0.09,front+1.01+i*0.34,10.9,0.54-i*0.18,1.33,0x676562);
      for (let f=3;f<floors;f++) {
        box(0,f*floor+0.48,front+0.96,15,0.24,2,pale);
        box(0,f*floor+1.05,front+1.91,15,1.15,0.16,wall);
      }
      lettering(id,0,7.8,front+4.06,3.58);
      for(const x of [-22,20]){
        box(x,height+1.4,-1.9,6.5,1.68,4.6,wall);
        box(x,height+2.28,-1.9,6.9,0.22,5,0x9ea4a6);
      }
      break;
    case 'B7': // 154021, 03:23. Dark stone surround and perforated crown.
    case 'B6':
      portico(0, id === 'B7' ? 14 : 9, id === 'B7' ? 8.95 : 5, 2.6, stone);
      box(0, height + 2.3, front - 0.14, w, 0.55, 0.32, wall);
      for (let i = 0; i <= bays; i++) box(i * bay - w / 2, height + 1.6, front - 0.14, 0.54, 1.6, 0.32, wall);
      lettering(id, 0, id === 'B7' ? 7.8 : 3.8, front + 0.3, 3.6);
      break;
    case 'B5': {
      // V2 05:03–05:17 and 06:04. Slatted stair enclosure faces the B13 lane.
      const east=w/2;
      for (let f=1;f<floors;f++) {
        const y=f*floor+0.48;
        box(0,y,front+0.74,w,0.27,1.62,0xc7cac8);
        box(0,y+0.56,front+1.48,w,1.06,0.17,pale);
        for (const dy of [1.17,1.38]) box(0,y+dy,front+1.49,w,0.054,0.07,0x646c6e);
        for(let j=0;j<=24;j++) box(-east+j*w/24,y+1.22,front+1.5,0.045,0.38,0.05,0x676d71);
        for(const x of [-east+0.08,east-0.08]) box(x,y+0.62,front+0.75,0.18,1.19,1.58,wall);
        for(const x of [-12.4,-4.1,4.1,12.4,14.7]) {
          box(x,y+0.61,front+1.81,1.03,0.69,0.5,0xbdbeb8);
          for(let j=-2;j<=2;j++) box(x-0.1,y+0.61+j*0.1,front+2.07,0.56-0.044*j*j,0.077,0.035,0x4c5052);
        }
      }
      for(const z of [-4.34,4.34]) box(east+0.81,height/2+0.54,z,1.72,height,0.79,wall);
      box(east+0.41,height/2+2.51,0,0.92,height-3.75,8.02,0x29333c);
      for(let j=0;j<83;j++) box(east+1.04,4.36+j*0.24,0,0.21,0.115,8.04,0x52545b);
      for(let j=-2;j<=2;j++) box(east+1.13,height/2+2.51,j*1.94,0.11,height-3.75,0.11,0x252d31);
      lettering(id,east+1.26,15.7,0,3.35,'#b32332','',1);
      box(east+0.38,2.15,0,0.77,4.15,7.9,0x303d42);
      for(let j=-3;j<=3;j++) box(east+0.8,2.19,j*1.08,0.1,3.98,0.07,0x838c89);
      box(east+2.44,4.28,0,4.92,0.4,9.44,0x444549);
      for(let i=0;i<6;i++) box(east+1.08+i*0.32,0.48-i*0.08,0,0.55,0.96-i*0.16,5.18,0x717272);
      box(east+3.98,0.47,0,1.99,0.94,5.2,0x868684);
      for(const dx of [3.06,4.89]){
        box(east+dx,0.56,6.78,0.15,0.33,8.69,0xaaa9a6,0.109);
        for(const dy of [0.99,1.39]) box(east+dx,dy,6.78,0.065,0.07,8.69,0x575c5d,0.109);
        for(let k=0;k<15;k++) box(east+dx,1.33-k*0.065,2.6+k*0.59,0.045,0.94,0.045,0x676e70);
      }
      box(east+3.98,0.43,6.78,1.86,0.16,8.69,0xb0afac,0.109);
      box(0,1.15,front+0.13,w,2.26,0.22,0xbabdbc);
      for(let j=0;j<9;j++) box(0.4+j*1.73,2.37,front+0.24,1.28,0.52,0.24,0x393f42);
      portico(-7,5.4,3.57,1.2,0x55565a);
      break;
    }
    case 'B3':
      for (let x = -18; x <= 18; x += 6) box(x, height / 2 + 0.8, front + 0.42, 0.78, height + 0.7, 0.9, wall);
      portico(0, 13, 5.4, 3.4, 0xbebcb4);
      box(0, 6.57, front + 3.33, 12, 2, 0.22, 0x24292b);
      lettering('BỆNH VIỆN ĐA KHOA HÒA BÌNH', 0, 6.93, front + 3.47, 10.6, '#ff5750');
      lettering('KHU KỸ THUẬT CAO', 0, 6.15, front + 3.48, 7, '#73eb95');
      break;
    case 'A2': {
      // Silver portal with a suspended glass canopy, mint spandrels and deep fins.
      for(const side of [-1,1]) {
        for(let j=0;j<6;j++) box(side*(w/2-0.24-j*0.48),height/2+0.47,front+0.54,0.16,height+0.4,1.19,pale);
        box(side*6.01,3.36,front+0.69,0.79,6.72,1.45,0xa6acaf);
        box(side*3.18,2.46,front+0.5,0.35,4.92,0.9,0x4e595b);
      }
      for(const side of [-1,1]){
        for(let j=0;j<5;j++) box(side*(10.12+0.57*j),height/2+0.36,front+0.62,0.19,height,1.31,pale);
        for(let j=0;j<4;j++) box(side*8,1.74+j*2.64,front+0.39,3.07,0.16,0.68,0x9aabaa);
        box(side*12.27,0.62,front+0.29,11.4,0.54,0.63,0x67504a);
      }
      box(0,6.35,front+0.62,12.79,1.15,1.61,0xb1b8b8);
      box(0,2.33,front+0.28,6.25,4.39,0.46,0x34484d);
      for(let i=-3;i<=3;i++) box(i,2.3,front+0.54,0.062,4.33,0.1,0x8b989c);
      box(0,3.51,front+0.57,6.33,0.09,0.12,0x909999);
      box(0,4.27,front+1.94,8.26,0.12,3.86,0x7e9b99);
      for(let i=-4;i<=4;i+=2){
        box(i,4.15,front+1.94,0.08,0.16,3.9,0x344344);
        box(i,4.97,front+2.23,0.043,0.043,3.56,0x556265,0.41);
      }
      for(let i=0;i<4;i++) box(0,0.29-i*0.072,front+1.16+i*0.36,5.81,0.58-i*0.144,1.31,stone);
      break;
    }
    case 'A6':
    case 'HM':
    case 'TH':
    case 'BV':
    case 'PCCC': {
      // Across from B3, the small public entrances face back into the campus.
      const span=id==='A6'?w-1:id==='TH'?w:Math.min(w,9.6);
      const reach=id==='BV'?1.03:id==='A6'?2.97:2.14;
      box(0,1.8,-front-0.12,3.64,2.91,0.24,0x364442);
      for(let j=-2;j<=2;j++) box(j*0.87,1.78,-front-0.25,0.07,2.94,0.08,pale);
      box(0,2.69,-front-0.25,3.57,0.08,0.07,pale);
      box(0,3.48,-front-reach/2,span,0.18,reach,id==='TH'?0x426c58:wall,-0.064);
      box(0,3.48,-front-reach,span,0.39,0.17,id==='TH'?0x215941:0xcfcbc1);
      for(let j=0;j<3;j++) box(0,0.27-j*0.09,-front-0.6-j*0.32,4.2,0.54-j*0.18,0.72,0x9c9992);
      if(id==='A6'){
        for(const x of [-12.6,-8.4,-4.2,4.2,8.4,12.6]) box(x,1.71,-front-2.7,0.38,3.42,0.38,pale);
        for(const side of [-1,1]) box(0,height+1.86,side*(front/2+0.14),w+1.16,0.21,front+0.78,0x905141,side*0.34);
        lettering('A6',9.18,height+0.06,-front-0.26,2.96,'#98322c','',2);
      }
      break;
    }
    case 'ST':
    case 'CT': {
      // Recessed glazed shopfront under the fascia.
      box(0,1.94,front+0.06,w-0.35,2.85,0.18,0x344549);
      for(let j=0;j<=6;j++) box((j/6-0.5)*(w-0.37),1.94,front+0.19,0.075,2.87,0.09,0x8c8f86);
      box(0,2.65,front+0.2,w-0.35,0.08,0.1,0x979689);
      box(0,0.48,front+0.53,w,0.19,1.16,0x8b8a83);
      box(0,0.31,front+1.19,w,0.17,0.41,0xa6a39e);
      const color = shop && id==='CT'?0xd09936:0x306478;
      for(const side of [-1,1]){
        box(side*(w/2+0.13),1.94,0,0.26,2.88,d-0.28,0x34474c);
        for(let i=0;i<=5;i++) box(side*(w/2+0.29),1.91,(i/5-0.5)*(d-0.28),0.12,2.91,0.095,0x766d5f);
      }
      box(0,3.51,0,w+1.55,0.18,d+1.41,stone);
      box(0,4.04,0,w+1.39,0.89,d+1.3,0x3b4244);
      for(const side of [-1,1]) box(0,4.49,side*(front+0.67),w+1.4,0.1,0.11,color);
      lettering(id==='CT'?'CĂNG TIN':'SIÊU THỊ MINI',0,4.04,front+0.68,5.7,'#eac06f');
      break;
    }
    case 'B4':
      box(w/2+0.12,2,0,0.26,3.52,6.3,0x34424a);
      for(const z of [-3,-1.5,0,1.5,3]) box(w/2+0.29,2,z,0.09,3.52,0.09,pale);
      for(const x of [-18,-13,-8,-3,2,7,12,17]) box(x,4.53,-front-0.21,0.24,8.69,0.45,0xd2b994);
      lettering('B4',w/2+0.22,7,0,3.6,'#ad2422','',1);
      break;
    case 'ĐT':
      box(0,4.04,front+1.35,w+0.36,0.31,3.17,0x855841);
      for(let j=-2;j<=2;j++) column(j*5.6,1.97,front+2.64,0.41,3.94);
      for(const side of [-1,1]) box(0,height+2.05,side*(front/2+0.17),w+1,0.17,front+0.91,0x794b3f,side*0.33);
      pane(0,1.86,1,3.83,3.04,4,0x454840);
      lettering('NHÀ ĐẠI THỂ',0,3.98,front+2.97,5.5,'#efe7ce','#553c2e');
      break;
    case 'B11':
      box(-w/2-1.02,3.56,0,2.08,0.22,7.64,0x41635f);
      box(-w/2-0.19,1.86,0,0.42,3.06,4,0x374d56);
      for(const z of [-3.27,3.27]) box(-w/2-1.87,1.76,z,0.22,3.52,0.22,pale);
      for(let i=1;i<floors;i++) box(-w/2-0.39,i*floor+0.56,0,0.91,0.22,d,0xd5d7d7);
      break;
    case 'KD':
      portico(0,6.3,3.6,1.66,0xa69a87);
      lettering('KHOA DƯỢC',0,3.61,front+1.68,4.66,'#f2f2e8','#236761');
      break;
    case 'NXNT':
    case 'XLNT':
    case 'TB':
    case 'GAS':
    case 'TD':
      box(0,height+1.14,0,w+0.72,0.17,d+0.73,0x455a57);
      for(let i=-1;i<=1;i++) box(i*0.98,1.92,front+0.24,0.95,3.16,0.2,0x657877);
      for(let i=0;i<13;i++) box(0,1.05+i*0.15,front+0.37,2.72,0.065,0.07,0x33413f);
      break;
    case 'A1':
      box(0, height / 2 + 2, front + 0.36, 4.7, height - 3, 0.48, 0x474742);
      for (let i = 0; i < 30; i++) box(0, 4.9 + i * 0.4, front + 0.65, 4.6, 0.08, 0.15, 0x69665d);
      portico(0, 9, 4.2, 2.3, 0x175174);
      break;
    case 'B18':
      box(0, 4.1, front + 1.1, w + 0.2, 0.15, 2.5, 0x416e5e, 0.09);
      lettering(id, 0, 4.6, front + 0.14, 3);
      break;
    case 'B16': {
      // 154021 01:22–01:50. The numbered porch and MRI ramp meet at a corner.
      const west = -w / 2;
      const rail = 0x777c80;
      const deck = 0xae9387;
      box(west-1.08,4.28,0,2.49,0.33,d+0.36,wall);
      box(west-1.02,0.39,0,2.16,0.78,d,0x878482);
      box(west-1.02,0.8,0,2.19,0.07,d,deck);
      for (const z of [-4.16,-1.66,1.66,4.16]) {
        box(west-1.98,2.46,z,0.29,3.38,0.29,pale);
        box(west-1.98,4.09,z,0.41,0.12,0.41,rail);
      }
      for (const side of [-1,1]) {
        for (const h of [1.01,1.55,1.72]) box(west-2.05,h,side*2.96,0.045,0.045,2.74,rail);
        for(let j=0;j<9;j++) box(west-2.05,1.3,side*(1.62+j*0.33),0.035,0.85,0.035,rail);
        box(west-0.09,2.02,side*0.57,0.15,2.39,1.09,frame);
        box(west-0.18,2.3,side*0.57,0.06,1.32,0.94,0xb6c2c4);
        box(west-0.18,3.4,side*0.57,0.06,0.33,0.98,0x657170);
        box(west-0.23,1.85,side*0.12,0.07,0.33,0.05,rail);
        box(west-0.06,3.88,side*0.54,0.13,0.29,0.42,0x323537);
      }
      for(let j=0;j<5;j++) {
        const h=0.8-j*0.16;
        box(west-2.28-j*0.31,h/2,0,0.33,h,3.04,0x989795);
        box(west-2.3-j*0.31,h,0,0.36,0.04,3.08,0xc3c3c0);
      }
      lettering('15',west-0.13,3.24,-2.85,1.75,'#92222a','',-1);
      for(const x of [-5.85,-2.68,0.12]) pane(x,2.16,-1,1.37,1.94,2,0x666960);
      for(const y of [0.91,1.2,3.3,3.52]) box(0,y,-front-0.05,w,0.035,0.06,0x86888c);
      for(let j=0;j<12;j++) box(-7+j*0.52,3.86,-front-0.05,0.12,0.12,0.08,stone);
      box(5.76,1.97,-front-0.13,2.13,2.54,0.23,frame);
      box(5.76,1.96,-front-0.26,1.86,2.34,0.06,0x465055);
      box(5.76,1.96,-front-0.31,0.09,2.34,0.06,frame);
      box(1.86,3.65,-front-0.16,9.45,0.99,0.18,0x792339);
      lettering('KHOA CHẨN ĐOÁN HÌNH ẢNH',1.86,3.89,-front-0.27,3.67,'#fff4cf','',2);
      lettering('KHU CHỤP CỘNG HƯỞNG TỪ 1.5 TESLA',1.86,3.44,-front-0.27,5.1,'#ffda81','',2);
      // Cast ramp with a level landing in front of the MRI door.
      box(5.77,0.37,-front-1.17,3.1,0.74,2.34,0x999997);
      const ramp = (z: number, y: number, h: number, depth: number, color: number) => {
        box(-0.26,y,z,9,h,depth,color);
        transform.rotation.z = Math.atan(0.72/9);
        transform.updateMatrix();
        parts[parts.length-1].copy(transform.matrix);
      };
      ramp(-front-1.17,0.3,0.16,2.3,0xaaa9a6);
      for(let i=0;i<36;i++){
        const h=0.02+0.02*i;
        box(-4.635+i*0.25,h/2,-front-1.17,0.25,h,2.28,0x888883);
      }
      for(const offset of [0.08,2.26]) ramp(-front-offset,0.36,0.225,0.15,0x858582);
      for(let i=0;i<3;i++) box(7.52+i*0.32,0.3-i*0.1,-front-1.17,0.32,0.6-i*0.2,2.24,0x989792);
      break;
    }
    case 'A5':
      portico(0, w, 7.95, 1.2, pale);
      for (let x = -6; x <= 6; x += 4) box(x, 4, front + 1, 0.36, 8, 0.4, pale);
      break;
    case 'B12':
      box(0, height + 1.15, 0, w + 0.66, 0.26, d + 0.7, 0x36594e);
      break;
    case 'B13':
      box(0,height+1.15,0,w+0.54,0.22,d+0.56,0x797772);
      box(-w/2-0.12,5.47,0,0.21,1.14,d,0x9b4a31);
      for (const z of [-4.4,0,4.4]) {
        box(-w/2-0.1,6.99,z,0.17,2.12,1.85,pale);
        box(-w/2-0.21,6.99,z,0.06,1.92,1.66,0x626b6b);
        for(let j=-3;j<=3;j++) box(-w/2-0.27,6.99,z+j*0.24,0.05,1.93,0.04,pale);
      }
      box(-w/2-0.15,2.03,0,0.33,3.33,3.81,0x405157);
      box(-w/2-1.22,3.88,0,2.56,0.19,5.12,0x406558);
      lettering('KHOA Y DƯỢC CỔ TRUYỀN',-w/2-0.32,4.62,0,5.71,'#ffecb6','#852637',-1);
      break;
    case 'C14':
      for (const s of [-1, 1]) box(0, height + 1.51, s * (front / 2 + 0.08),
        w + 1, 0.2, front + 0.62, 0x943e31, s * 0.29);
      box(w/2+1.09,3.96,0,2.45,0.62,d+0.4,0xd4d3cc);
      for(const z of [-3.43,-1.15,1.15,3.43]){
        column(w/2+1.93,1.86,z,0.34,3.72);
        box(w/2+1.93,3.49,z,0.5,0.39,0.5,0x854c37);
        box(w/2+1.93,3.65,z,0.63,0.12,0.63,0x794233);
      }
      for (const side of [-1,1]) {
        box(w/2+1.94,0.94,side*2.4,0.25,1.8,2.59,0xdad9d2);
        box(w/2+1.94,1.86,side*2.4,0.31,0.11,2.67,pale);
        box(w/2+1.12,0.91,side*3.61,1.92,1.77,0.18,wall);
      }
      for(let i=0;i<3;i++) box(w/2+2.07+i*0.24,0.38-i*0.11,0,0.56,0.76-i*0.22,2.02,0x86837e);
      box(w/2+0.12,1.45,0,0.22,2.76,2.24,0x423e35);
      box(w/2+0.17,3.19,0,0.13,0.43,1.61,0x433c33);
      for(let i=-3;i<=3;i++) box(w/2+0.25,3.19,i*0.22,0.04,0.48,0.06,pale);
      lettering(id,w/2+2.34,3.98,-2,1.8,'#9e251e','',1);
      break;
    case 'B8':
      portico(0, 12, 5.7, 2.6, 0x54595e);
      for (const x of [-w / 2 + 2.6, w / 2 - 2.6]) box(x, height / 2 + 0.5, front + 0.24, 5.2, height, 0.65, wall);
      break;
  }
  if (['B9','B6','B7','B8','A1','A5','B12','B13','B11'].includes(id)) {
    for (const s of [-1, 1]) lettering(id, s * (w / 2 + 0.18), height * 0.76, 0, 3.8, '#94262a', '', s);
  }
  if (rounded.length) {
    const shafts = new THREE.InstancedMesh(trackGeo(new THREE.CylinderGeometry(0.5,0.5,1,20)),
      trackMat(new THREE.MeshStandardMaterial({color:pale})),rounded.length);
    rounded.forEach((matrix,i)=>shafts.setMatrixAt(i,matrix));
    root.add(shafts);
  }
  const mesh = new THREE.InstancedMesh(trackGeo(new THREE.BoxGeometry()),
    trackMat(new THREE.MeshStandardMaterial({ roughness: 0.76 })), parts.length);
  const color = new THREE.Color();
  parts.forEach((m, i) => {
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, color.setHex(shades[i]));
  });
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.userData.blockId = id;
  root.add(mesh);
  return { root, mesh };
}
