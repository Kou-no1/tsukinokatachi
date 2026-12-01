import assert from 'node:assert/strict';
import test from 'node:test';
import geometry from '../dist/venus-geometry.js';

const {calculate, presets} = geometry;
function near(actual, expected, tolerance = 1e-9) {
  assert.ok(Math.abs(actual - expected) < tolerance, `${actual} differs from ${expected}`);
}

test('conjunctions have opposite phases and extremal diameters on the same solar bearing', () => {
  const nearVenus = calculate(presets.inferior);
  const farVenus = calculate(presets.superior);
  for (const result of [nearVenus, farVenus]) {
    assert.equal(result.elongationDeg, 0);
    assert.equal(result.brightSide, 'none');
    assert.equal(result.sky, 'conjunction');
  }
  assert.equal(nearVenus.conjunction, 'inferior');
  assert.equal(farVenus.conjunction, 'superior');
  assert.equal(nearVenus.fraction, 0);
  assert.equal(farVenus.fraction, 1);
  near(nearVenus.distanceAU, 0.277);
  near(farVenus.distanceAU, 1.723);
  near(nearVenus.angularDiameterArcsec, 60.25, 0.05);
  near(farVenus.angularDiameterArcsec, 9.69, 0.05);
  near(nearVenus.diameterRatio, 1);
  near(farVenus.diameterRatio, 0.161, 0.001);
});

test('opposite greatest elongations have matching half disks with reversed illumination', () => {
  const east = calculate(presets.eastern);
  const west = calculate(presets.western);
  assert.equal(east.sky, 'evening');
  assert.equal(west.sky, 'morning');
  assert.equal(east.brightSide, 'right');
  assert.equal(west.brightSide, 'left');
  near(east.signedElongationDeg, 46.30, 0.03);
  near(west.signedElongationDeg, -east.signedElongationDeg);
  for (const result of [east, west]) {
    near(result.phaseAngleDeg, 90);
    near(result.fraction, 0.5);
    assert.ok(calculate(result.angle - 1).elongationDeg < result.elongationDeg);
    assert.ok(calculate(result.angle + 1).elongationDeg < result.elongationDeg);
  }
});

test('angles wrap through conjunction and reflect without changing phase or size', () => {
  assert.deepEqual(calculate(-30), calculate(330));
  assert.deepEqual(calculate(360), calculate(0));
  const morning = calculate(30);
  const evening = calculate(330);
  near(morning.fraction, evening.fraction);
  near(morning.diameterRatio, evening.diameterRatio);
  assert.ok(morning.fraction > 0 && morning.fraction < 0.5);
  assert.ok(evening.signedElongationDeg > 0 && morning.signedElongationDeg < 0);
  assert.throws(() => calculate(NaN), RangeError);
});
