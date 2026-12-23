import type { CameraPreset } from './hospitalData';

// Seconds in the field recording, landmark, camera X/Z and aim point X/Y/Z.
// Positions are visual estimates in scene units, at pedestrian eye height.
type Stop = [number, string, number, number, number, number, number];
const recordings: [string, Stop[]][] = [
  ['153356', [
    [6,'Lối Tây B9',-55.7,-74,-51,2,-65],
    [30,'C14',-55,-78,-66,2,-80],
    [95,'Sau B9',-32,-78.35,-9,6,-74],
    [125,'Nhà bơm',-30,-78,-30,2,-86],
    [168,'Máy phát',3,-82,4,1.8,-85],
    [229,'Hông B9',26.9,-75,28.1,2,-57],
    [265,'Sảnh B9',-18,-44,-8,4.6,-52],
    [302,'Lối nối B7',-11.5,-45.6,-5,2,-45.8],
    [345,'Hiên C14',-55,-73,-63,2,-77],
    [372,'Xe bên C14',-54.3,-66,-44,2,-68],
  ]],
  ['154021', [
    [21,'Cửa B18',-73,-23,-68,2.6,-28],
    [40,'Dọc B18',-73,-15,-74,2,-37],
    [52,'Hông B8',-83.6,1,-73,4,2.8],
    [90,'Nhà 15',-90,32,-84,2.25,33],
    [106,'Dốc MRI',-78,24,-73,2,29],
    [118,'Xe cạnh B8',-69,21.7,-49,2,21],
    [126,'Sảnh B8',-53,22,-48,4,12],
    [195,'Hành lang',-20,2.1,7,2,0.5],
    [212,'Sân chơi',-5,-4,1,3,-10],
    [268,'Sảnh B6',33,16,39,3,8],
    [310,'Thang B5',75,-14,64,6,-27],
    [383,'B12',76,-38,83,2,-47],
    [462,'Xe trước B12',75,-37.5,94,2,-39.4],
    [541,'Ban công B5',55,-14,59,6,-22],
    [667,'Về B8',-38,21,-58,2,17],
  ]],
  ['155307', [
    [9,'Qua B3',-34,41,-34,2,65],
    [58,'Khu dịch vụ',-54,83,-43,2,93],
    [85,'Mặt A2',-49,74,-61,5,68],
    [154,'Bảng điện tử',-15,82,-19,2,69],
    [160,'Vườn đá B3',2,87,-6,3,73],
    [175,'Tiểu cảnh B3',6,83,-5,2,81],
    [182,'ATM và nhà xe',31,81,24.8,2,93],
    [192,'Nhà xe máy',24,86,33,1.75,93],
    [217,'Xe trước A1',37,81,51,2,88],
    [294,'Thang A1',76,55,70,3,60],
    [326,'Căng tin',30,40,36,2.6,35],
    [352,'A5',32,49,45,4,45],
    [430,'Lối qua B3',-34,55,-36,2,43],
    [451,'Bậc sảnh B8',-47,22,-48,4,11],
    [485,'Hông nhà 15',-88,29,-85,2,36],
    [511,'Dọc B18',-73,-15,-70,2,-30],
    [532,'Đường về C14',-54,-51,-70,3,-61],
  ]],
];

export const videoRoutes = recordings.map(([file, stops], index) => ({
  label: `Tuyến ${index+1} · Video ${file}`,
  views: stops.map(([sec, name, x, z, tx, ty, tz]): CameraPreset => ({
    id: `v${index+1}_${sec}`,
    label: `T${index+1} · ${Math.floor(sec/60)}:${String(sec%60).padStart(2,'0')} · ${name}`,
    position: [x, 1.65, z],
    target: [tx, ty, tz],
  })),
}));
