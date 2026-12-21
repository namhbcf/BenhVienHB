import test from 'node:test';
import assert from 'node:assert/strict';
import { getBlockById, HOSPITAL_GATES } from '../data/hospitalData';
import {
  EMERGENCY_BLOCK_ID,
  EMERGENCY_GATE_ID,
  NATIONAL_EMERGENCY_NUMBER,
  getEmergencyGuidance,
  getTwentyFourSevenBlocks,
  isEmergencyGuidanceComplete,
} from './emergency';

test('emergency guidance points at a real 24/7 clinical block and a real gate', () => {
  const guidance = getEmergencyGuidance();
  const block = getBlockById(guidance.emergencyBlockId);

  assert.ok(block, 'emergency block must exist in the dataset');
  assert.equal(block.category, 'clinical');
  assert.equal(guidance.emergencyBlockId, EMERGENCY_BLOCK_ID);
  assert.equal(guidance.gateId, EMERGENCY_GATE_ID);
  assert.ok(HOSPITAL_GATES[guidance.gateId]);
  assert.equal(guidance.dataComplete, true);
  assert.equal(isEmergencyGuidanceComplete(guidance), true);
});

test('national emergency number 115 is always the primary contact', () => {
  const { contacts } = getEmergencyGuidance();
  assert.ok(contacts.length >= 2);
  const primary = contacts.find((c) => c.primary);
  assert.ok(primary, 'a primary contact is required');
  assert.equal(primary.number, NATIONAL_EMERGENCY_NUMBER);
  assert.equal(primary.tel, '115');
  assert.match(primary.tel, /^\d+$/);
});

test('hospital hotline is dialable and independent from the network', () => {
  const { contacts } = getEmergencyGuidance();
  const hotline = contacts.find((c) => c.id === 'tong-dai-benh-vien');
  assert.ok(hotline);
  assert.match(hotline.tel, /^\+?\d{8,15}$/);
  assert.ok(!hotline.tel.includes('.'));
  assert.ok(hotline.description.length > 20);
});

test('route steps never reference an unknown block and always include the gate turn', () => {
  const guidance = getEmergencyGuidance();
  assert.ok(guidance.steps.length >= 3);
  for (const step of guidance.steps) {
    if (step.blockId) {
      assert.ok(getBlockById(step.blockId), `unknown block ${step.blockId}`);
    }
    if (step.gateId) {
      assert.ok(HOSPITAL_GATES[step.gateId], `unknown gate ${step.gateId}`);
    }
  }
  assert.ok(guidance.steps.some((s) => s.gateId === 'gate1'));
  assert.ok(guidance.preparation.length >= 3);
  assert.ok(guidance.disclaimer.includes('115'));
  assert.ok(guidance.lastVerified.length > 0);
});

test('the 24/7 block helper stays in sync with the guidance block', () => {
  const blocks = getTwentyFourSevenBlocks();
  assert.ok(blocks.includes(EMERGENCY_BLOCK_ID));
});
