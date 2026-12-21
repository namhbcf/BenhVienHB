import test from 'node:test';
import assert from 'node:assert/strict';
import {
  APPROACH_ORIGINS,
  DEPARTMENT_BLOCK_MAP,
  HOSPITAL_BLOCKS,
  HOSPITAL_LEADERSHIP_2026,
  HOSPITAL_PROFILE_2026,
  SKYBRIDGES,
  getBlockById,
  searchHospitalBlocks,
} from '../data/hospitalData';
import {
  REAL_HOSPITAL_PARCEL_LOCAL,
  REAL_OSM_POIS,
  REAL_SURROUNDING_BUILDINGS,
  REAL_SURROUNDING_ROADS,
} from '../data/realOsmContext';
import {
  CAMPUS_GEO_ORIGIN,
  blockToLatLngPolygon,
  latLngToLocal,
  latLngToSlippyTileFloat,
  localToLatLng,
  slippyTileToLatLng,
} from './geoProjection';
import {
  buildCombinedEntranceRoute,
  findInternalRoadPath,
} from './campusRouting';
import {
  GUIDED_3D_TOUR_STOPS,
  HOSPITAL_HISTORY_MILESTONES,
  HOSPITAL_YOUTUBE_VIDEOS,
  PATIENT_CHECKUP_STEPS,
  getVideoById,
  getVideosForBlock,
} from '../data/youtubeVideos';
import {
  CENTRAL_HOSPITAL_PARTNERS,
  DIGITAL_HEALTH_SYSTEMS,
  ECOSYSTEM_PARTNERS,
  getWeatherEffectLabel,
  mapWeatherCodeTo3DEffect,
} from '../data/partnersData';

test('all 33 blocks exist with unique IDs and B8 is shifted left behind B3', () => {
  assert.equal(HOSPITAL_BLOCKS.length, 33);
  const ids = new Set(HOSPITAL_BLOCKS.map((b) => b.id));
  assert.equal(ids.size, 33);

  const b3 = getBlockById('B3')!;
  const b8 = getBlockById('B8')!;
  const b6 = getBlockById('B6')!;
  const b7 = getBlockById('B7')!;
  const b9 = getBlockById('B9')!;

  assert.ok(b3 && b8 && b6 && b7 && b9);
  // B8 must sit clearly shifted left (-X) behind B3, not aligned directly behind B3
  assert.ok(b8.x < b3.x - 30, `Expected B8.x (${b8.x}) < B3.x - 30 (${b3.x - 30})`);
  assert.ok(b8.z < b3.z - 25, `Expected B8 behind B3`);
  // B6 sits to the right (+X) across the central courtyard from B8
  assert.ok(b6.x > b3.x + 30, `Expected B6.x (${b6.x}) > B3.x + 30`);
  // B7 and B9 sit centered along the central spine behind B8-B6
  assert.equal(b7.x, b3.x);
  assert.equal(b9.x, b3.x);
  assert.ok(b7.z < b8.z - 25);
  assert.ok(b9.z < b7.z - 25);
  assert.equal(SKYBRIDGES.length, 7);
});

test('localToLatLng, latLngToLocal, and Slippy Tile projections are exact 1:1 inverses', () => {
  assert.equal(CAMPUS_GEO_ORIGIN.scaleX, 1.0);
  assert.equal(CAMPUS_GEO_ORIGIN.scaleZ, 1.0);

  const samples = [
    { x: 0, z: 0 },
    { x: -5, z: 105 }, // Gate 1
    { x: 77, z: 105 }, // Gate 2
    { x: -46, z: 12 }, // B8
    { x: 38, z: 12 }, // B6
    { x: -136, z: 245 }, // Cầu Hữu Nghị
  ];

  for (const pt of samples) {
    const ll = localToLatLng(pt.x, pt.z);
    const back = latLngToLocal(ll.lat, ll.lng);
    assert.ok(
      Math.abs(back.x - pt.x) < 0.05 && Math.abs(back.z - pt.z) < 0.05,
      `Round-trip mismatch for (${pt.x}, ${pt.z}) -> (${back.x.toFixed(3)}, ${back.z.toFixed(3)})`,
    );
  }

  // Slippy tile round-trip at zoom 17 (used for 3D Esri satellite draping)
  const tile = latLngToSlippyTileFloat(CAMPUS_GEO_ORIGIN.lat, CAMPUS_GEO_ORIGIN.lng, 17);
  const backLL = slippyTileToLatLng(tile.tx, tile.ty, 17);
  assert.ok(Math.abs(backLL.lat - CAMPUS_GEO_ORIGIN.lat) < 1e-5);
  assert.ok(Math.abs(backLL.lng - CAMPUS_GEO_ORIGIN.lng) < 1e-5);

  const poly = blockToLatLngPolygon(getBlockById('B3')!);
  assert.equal(poly.length, 4);
});

test('every single one of the 33 blocks is reachable via Dijkstra from Gate 1 and Gate 2', () => {
  for (const block of HOSPITAL_BLOCKS) {
    const fromG1 = findInternalRoadPath('ccl_g1_curb', block.dropOff.nodeId);
    const fromG2 = findInternalRoadPath('ccl_g2_curb', block.dropOff.nodeId);
    assert.ok(
      fromG1.length >= 2,
      `Block ${block.id} unreachable from Gate 1 (node ${block.dropOff.nodeId})`,
    );
    assert.ok(
      fromG2.length >= 2,
      `Block ${block.id} unreachable from Gate 2 (node ${block.dropOff.nodeId})`,
    );
  }
});

test('map-to-3D entrance routing stitches external approach, gate turn-in, and multi-mode ETA seamlessly', () => {
  for (const origin of APPROACH_ORIGINS) {
    const driveRoute = buildCombinedEntranceRoute({
      origin,
      destinationBlockId: 'B8',
      gateSelection: 'gate1',
      travelMode: 'driving',
    });
    const footRoute = buildCombinedEntranceRoute({
      origin,
      destinationBlockId: 'B8',
      gateSelection: 'gate1',
      travelMode: 'foot',
    });
    assert.ok(driveRoute.externalLatLngs.length >= 3);
    assert.ok(driveRoute.internalLatLngs.length >= 2);
    assert.ok(driveRoute.local3DPath.length >= 6);
    assert.ok(driveRoute.gateSplitIndex > 0 && driveRoute.gateSplitIndex < driveRoute.local3DPath.length);
    assert.ok(driveRoute.totalDistanceMeters > 100);
    assert.ok(footRoute.estimatedMinutes >= driveRoute.estimatedMinutes);
    assert.equal(driveRoute.destinationBlockId, 'B8');
  }
});

test('real 12/2026 OSM surrounding context and 45 official departments are complete', () => {
  assert.ok(REAL_HOSPITAL_PARCEL_LOCAL.length >= 6);
  assert.ok(REAL_SURROUNDING_BUILDINGS.length >= 100);
  assert.ok(REAL_SURROUNDING_ROADS.length >= 50);
  assert.ok(REAL_OSM_POIS.length >= 5);

  const allDepts = [
    ...HOSPITAL_PROFILE_2026.departmentsBreakdown.functional,
    ...HOSPITAL_PROFILE_2026.departmentsBreakdown.clinical,
    ...HOSPITAL_PROFILE_2026.departmentsBreakdown.paraclinical,
  ];
  assert.equal(allDepts.length, 45);

  // Official Ban Giám đốc & 100% 45-department mapping to real 3D blocks
  assert.equal(HOSPITAL_LEADERSHIP_2026.length, 3);
  for (const leader of HOSPITAL_LEADERSHIP_2026) {
    assert.ok(getBlockById(leader.blockId), `Leader ${leader.id} references unknown block`);
  }
  for (const dept of allDepts) {
    const loc = DEPARTMENT_BLOCK_MAP[dept];
    assert.ok(loc, `Missing DEPARTMENT_BLOCK_MAP entry for "${dept}"`);
    assert.ok(getBlockById(loc.blockId), `Department "${dept}" maps to unknown block ${loc.blockId}`);
  }
});

test('department search finds clinical blocks across Vietnamese floor specialties', () => {
  const cardio = searchHospitalBlocks('tim mạch');
  assert.ok(cardio.some((b) => b.id === 'B7'));
  assert.ok(cardio.some((b) => b.id === 'B9'));

  const surgery = searchHospitalBlocks('chấn thương');
  assert.ok(surgery.some((b) => b.id === 'B8'));

  const ent = searchHospitalBlocks('răng');
  assert.ok(ent.some((b) => b.id === 'B6'));
});

test('official YouTube video library, guided tour stops, and checkup flow map cleanly to 3D blocks', () => {
  assert.ok(HOSPITAL_YOUTUBE_VIDEOS.length >= 20);
  const seen = new Set<string>();
  for (const v of HOSPITAL_YOUTUBE_VIDEOS) {
    assert.match(v.id, /^[a-zA-Z0-9_-]{11}$/, `Invalid YouTube ID: ${v.id}`);
    assert.ok(!seen.has(v.id), `Duplicate YouTube ID: ${v.id}`);
    seen.add(v.id);
    if (v.blockId) {
      assert.ok(getBlockById(v.blockId), `Video ${v.id} references unknown block ${v.blockId}`);
    }
  }
  assert.ok(getVideosForBlock('B3').length >= 3);
  assert.ok(getVideosForBlock('B8').length >= 2);
  assert.ok(getVideosForBlock('A2').length >= 3);

  assert.equal(GUIDED_3D_TOUR_STOPS.length, 6);
  for (const stop of GUIDED_3D_TOUR_STOPS) {
    assert.ok(getVideoById(stop.videoId), `Tour stop ${stop.id} references missing video ${stop.videoId}`);
    if (stop.blockId) {
      assert.ok(getBlockById(stop.blockId), `Tour stop ${stop.id} references unknown block ${stop.blockId}`);
    }
  }

  assert.ok(HOSPITAL_HISTORY_MILESTONES.length >= 5);
  assert.equal(PATIENT_CHECKUP_STEPS.length, 4);
  for (const s of PATIENT_CHECKUP_STEPS) {
    assert.ok(getBlockById(s.blockId), `Checkup step ${s.step} references unknown block ${s.blockId}`);
  }
});

test('3rd/4th/5th-party partners, digital health systems, and Open-Meteo 3D weather mapping are valid', () => {
  assert.ok(CENTRAL_HOSPITAL_PARTNERS.length >= 6);
  for (const partner of CENTRAL_HOSPITAL_PARTNERS) {
    assert.ok(partner.linkedBlockIds.length >= 1);
    for (const blockId of partner.linkedBlockIds) {
      assert.ok(getBlockById(blockId), `Partner ${partner.id} references unknown block ${blockId}`);
    }
  }

  assert.ok(DIGITAL_HEALTH_SYSTEMS.length >= 5);
  for (const sys of DIGITAL_HEALTH_SYSTEMS) {
    if (sys.linkedBlockId) {
      assert.ok(getBlockById(sys.linkedBlockId), `System ${sys.id} references unknown block ${sys.linkedBlockId}`);
    }
  }

  assert.ok(ECOSYSTEM_PARTNERS.length >= 4);

  assert.equal(mapWeatherCodeTo3DEffect(0), 'clear');
  assert.equal(mapWeatherCodeTo3DEffect(3), 'cloudy');
  assert.equal(mapWeatherCodeTo3DEffect(45), 'mist');
  assert.equal(mapWeatherCodeTo3DEffect(61), 'rain');
  assert.equal(mapWeatherCodeTo3DEffect(undefined), 'clear');
  assert.ok(getWeatherEffectLabel('rain').length > 0);
});
