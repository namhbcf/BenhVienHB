import test from 'node:test';
import assert from 'node:assert/strict';
import { APPROACH_ORIGINS, HOSPITAL_BLOCKS, HOSPITAL_GATES, getBlockById } from '../data/hospitalData';
import { PATIENT_CHECKUP_STEPS } from '../data/youtubeVideos';
import {
  PATIENT_JOURNEY_ROUTE_BLOCK_IDS,
  PATIENT_JOURNEY_INSURANCE_NOTES,
  buildPatientJourney,
  formatDistanceMeters,
  formatDuration,
  getPatientJourneyServiceMinutes,
} from './patientJourney';

test('hành trình mặc định giữ đủ 4 bước khám và thứ tự chặng A2 → A6 → B3 → TH', () => {
  const journey = buildPatientJourney({ travelMode: 'driving', gateId: 'auto' });

  assert.equal(journey.stepCount, 4);
  assert.equal(journey.validStepCount, 4);
  assert.equal(journey.sourceStepCount, PATIENT_CHECKUP_STEPS.length);
  assert.deepEqual(journey.skippedBlockIds, []);
  assert.deepEqual(journey.visitedBlockIds, ['A2', 'A6', 'B3', 'TH']);
  assert.deepEqual([...PATIENT_JOURNEY_ROUTE_BLOCK_IDS], ['A2', 'A6', 'B3', 'TH']);
  assert.equal(journey.gateSelectionWasAuto, true);

  journey.steps.forEach((step, index) => {
    assert.equal(step.step, index + 1);
    assert.equal(step.skipped, false);
    assert.ok(step.title.length > 0);
    assert.ok(step.description.length > 0);
    assert.ok(step.travelHint.length > 0);
  });
});

test('mọi block tham chiếu trong hành trình đều tồn tại trong sơ đồ 33 khối', () => {
  const journey = buildPatientJourney({ travelMode: 'bike', gateId: 'auto' });

  assert.equal(HOSPITAL_BLOCKS.length, 33);
  for (const step of journey.steps) {
    assert.ok(step.block, `Bước ${step.step} thiếu khối nhà`);
    const block = step.block!;
    const real = getBlockById(block.id);
    assert.ok(real, `Bước ${step.step} tham chiếu khối không tồn tại: ${block.id}`);
    assert.equal(block.code, real!.code);
    assert.equal(block.name, real!.name);
    assert.equal(block.floors, real!.floors);
    assert.ok(block.floorLabel.length > 0);
  }
  assert.ok(journey.steps.every((step) => step.inDefaultRoute));
});

test('tổng thời gian ước tính luôn dương và bằng tổng di chuyển + tiếp đón/dịch vụ', () => {
  for (const travelMode of ['driving', 'bike', 'foot'] as const) {
    const journey = buildPatientJourney({ travelMode, gateId: 'auto' });

    assert.ok(journey.totalInternalMeters > 0, `travelMode=${travelMode} tổng mét nội viện phải > 0`);
    assert.ok(journey.totalWalkMinutes > 0);
    assert.ok(journey.totalServiceMinutes > 0);
    assert.ok(journey.estimatedMinutes > 0);
    assert.equal(journey.estimatedMinutes, journey.totalWalkMinutes + journey.totalServiceMinutes);
    assert.equal(
      journey.totalServiceMinutes,
      journey.steps.reduce((sum, step) => sum + getPatientJourneyServiceMinutes(step.blockId), 0),
    );

    // Thời gian tích lũy phải tăng dần đều theo từng bước.
    let previousCumulative = 0;
    for (const step of journey.steps) {
      assert.ok(step.cumulativeMinutes > previousCumulative, `Bước ${step.step} chưa tăng thời gian tích lũy`);
      previousCumulative = step.cumulativeMinutes;
    }
    assert.equal(previousCumulative, journey.estimatedMinutes);
  }
});

test('chặng thiếu dữ liệu khối không làm crash và được đánh dấu skipped an toàn', () => {
  const journey = buildPatientJourney({
    travelMode: 'foot',
    gateId: 'auto',
    steps: [
      { step: 1, title: 'Tiếp đón', detail: 'Quầy A2', blockId: 'A2', blockLabel: 'Nhà A2' },
      {
        step: 2,
        title: 'Bước giả lập thiếu khối',
        detail: 'Khối không tồn tại trong sơ đồ',
        blockId: 'KHONG_CO',
        blockLabel: 'Khối không tồn tại',
      },
      { step: 3, title: 'Cận lâm sàng', detail: 'Nhà B3', blockId: 'B3', blockLabel: 'Nhà B3' },
    ],
  });

  assert.equal(journey.stepCount, 3);
  assert.equal(journey.validStepCount, 2);
  assert.deepEqual(journey.skippedBlockIds, ['KHONG_CO']);
  assert.equal(journey.steps[1].skipped, true);
  assert.equal(journey.steps[1].block, null);
  assert.ok(journey.steps[1].skippedReason && journey.steps[1].skippedReason.length > 0);
  assert.equal(journey.steps[1].legMeters, 0);
  assert.equal(journey.steps[1].serviceMinutes, 0);
  assert.ok(journey.steps[1].travelHint.length > 0);
  assert.ok(journey.estimatedMinutes > 0);
});

test('đi bộ luôn mất thời gian >= xe máy >= ô tô, khoảng cách không đổi theo phương tiện', () => {
  const drive = buildPatientJourney({ travelMode: 'driving', gateId: 'auto' });
  const bike = buildPatientJourney({ travelMode: 'bike', gateId: 'auto' });
  const foot = buildPatientJourney({ travelMode: 'foot', gateId: 'auto' });

  assert.ok(foot.estimatedMinutes >= drive.estimatedMinutes);
  assert.ok(foot.estimatedMinutes >= bike.estimatedMinutes);
  assert.ok(bike.estimatedMinutes >= drive.estimatedMinutes);
  assert.ok(foot.totalWalkMinutes >= drive.totalWalkMinutes);
  assert.equal(foot.totalServiceMinutes, drive.totalServiceMinutes);
  assert.equal(foot.totalInternalMeters, drive.totalInternalMeters);
  assert.equal(drive.travelModeLabel, 'Ô tô');
  assert.equal(foot.travelModeLabel, 'Đi bộ');
});

test('chọn cổng tự động trả về cổng hợp lệ và chọn cổng thủ công được tôn trọng', () => {
  const auto = buildPatientJourney({ travelMode: 'driving', gateId: 'auto' });
  assert.equal(auto.gateSelectionWasAuto, true);
  assert.ok(HOSPITAL_GATES[auto.gateId]);
  assert.equal(auto.gate.id, auto.gateId);

  const forced = buildPatientJourney({ travelMode: 'driving', gateId: 'gate2' });
  assert.equal(forced.gateSelectionWasAuto, false);
  assert.equal(forced.gateId, 'gate2');
  assert.equal(forced.gate.shortName, HOSPITAL_GATES.gate2.shortName);
  // Vào Cổng số 2 xa hơn Cổng số 1 với cùng bộ bước khám.
  assert.ok(forced.totalInternalMeters > 0);
  assert.ok(forced.estimatedMinutes >= auto.estimatedMinutes);
});

test('có điểm xuất phát thì tính thêm thời gian tới cổng, không có thì để null', () => {
  const origin = APPROACH_ORIGINS[0];
  assert.ok(origin);

  const withOrigin = buildPatientJourney({ originId: origin.id, travelMode: 'driving', gateId: 'auto' });
  assert.ok(withOrigin.origin);
  assert.equal(withOrigin.origin!.id, origin.id);
  assert.ok(withOrigin.approachMinutes !== null && withOrigin.approachMinutes > 0);

  const withoutOrigin = buildPatientJourney({ travelMode: 'driving', gateId: 'auto' });
  assert.equal(withoutOrigin.origin, null);
  assert.equal(withoutOrigin.approachMinutes, null);

  // originId không tồn tại vẫn phải trả về hành trình hợp lệ (fallback origin đầu tiên).
  const fallback = buildPatientJourney({ originId: 'khong_ton_tai', travelMode: 'foot', gateId: 'auto' });
  assert.ok(fallback.stepCount > 0);
  assert.ok(fallback.approachMinutes !== null);
});

test('ghi chú BHYT/giấy tờ, hotline và tóm tắt luôn có nội dung tiếng Việt', () => {
  const journey = buildPatientJourney({ travelMode: 'foot', gateId: 'auto' });

  assert.match(journey.hotline, /^0\d{3}\.\d{3}\.\d{3}$/);
  assert.ok(PATIENT_JOURNEY_INSURANCE_NOTES.length >= 4);
  assert.equal(journey.insuranceNotes, PATIENT_JOURNEY_INSURANCE_NOTES);
  assert.ok(journey.insuranceNotes.some((note) => note.includes('BHYT')));
  assert.ok(journey.insuranceNotes.some((note) => note.includes('CCCD')));
  // Không còn khẳng định/khuyến khích thanh toán QR, VietQR hay kiosk chưa được xác minh.
  const allNotes = [
    ...journey.insuranceNotes,
    ...journey.steps.flatMap((step) => step.notes),
  ].join('\n');
  assert.doesNotMatch(allNotes, /VietQR|QR|kiosk|Kiosk|VNeID/i);
  assert.match(allNotes, /quầy thu viện phí|theo hướng dẫn/i);
  // Cấp cứu phải hướng tới số 115 / Nhà B4 thay vì chỉ gọi hotline.
  assert.ok(journey.insuranceNotes.some((note) => /115/.test(note) && /B4/.test(note)));
  assert.ok(journey.entryInstructions.includes(journey.gate.shortName));
  assert.ok(journey.summary.includes('bước'));
  assert.ok(journey.summary.length > 0);
});

test('formatDuration và formatDistanceMeters định dạng tiếng Việt đúng', () => {
  assert.equal(formatDuration(0), '0 phút');
  assert.equal(formatDuration(15), '15 phút');
  assert.equal(formatDuration(60), '1 giờ');
  assert.equal(formatDuration(75), '1 giờ 15 phút');
  assert.equal(formatDuration(125), '2 giờ 5 phút');
  assert.equal(formatDuration(Number.NaN), '0 phút');
  assert.equal(formatDuration(-5), '0 phút');

  assert.equal(formatDistanceMeters(0), '0 m');
  assert.equal(formatDistanceMeters(58.4), '58 m');
  assert.equal(formatDistanceMeters(1240), '1,2 km');
  assert.equal(formatDistanceMeters(Number.NaN), '0 m');

  assert.equal(getPatientJourneyServiceMinutes('A2'), 15);
  assert.equal(getPatientJourneyServiceMinutes('B3'), 45);
  assert.ok(getPatientJourneyServiceMinutes('KHONG_CO') > 0);
});
