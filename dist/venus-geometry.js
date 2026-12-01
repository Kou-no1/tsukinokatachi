(() => {
  'use strict';

  // Coplanar circular teaching model in AU, viewed from ecliptic north.
  // Sun (0, 0), Earth (1, 0), Venus advances counterclockwise from the Earth ray.
  const orbitRadiusAU = 0.723;
  const radiusKm = 6051.8; // https://ssd.jpl.nasa.gov/planets/phys_par.html
  const auKm = 149597870.7;
  const rad = Math.PI / 180;
  const tangentAngle = Math.acos(orbitRadiusAU) / rad;
  const presets = Object.freeze({
    inferior: 0,
    western: tangentAngle,
    superior: 180,
    eastern: 360 - tangentAngle
  });

  function angularDiameter(distanceAU) {
    return 2 * Math.asin(radiusKm / (distanceAU * auKm)) * 3600 / rad;
  }
  const largestDiameter = angularDiameter(1 - orbitRadiusAU);

  function calculate(thetaDeg) {
    if (!Number.isFinite(thetaDeg)) throw new RangeError('金星の位置には有限の角度を指定してください');
    const angle = ((thetaDeg % 360) + 360) % 360;
    const cosine = Math.cos(angle * rad);
    const conjunction = angle === 0 ? 'inferior' : angle === 180 ? 'superior' : null;
    const sine = conjunction ? 0 : Math.sin(angle * rad);
    const venus = {x: orbitRadiusAU * cosine, y: orbitRadiusAU * sine};
    const distanceAU = Math.hypot(1 - venus.x, venus.y);

    // At Venus, the angle between the rays to the Sun and to Earth sets the phase.
    const phaseAngle = Math.atan2(Math.abs(sine), orbitRadiusAU - cosine);
    const fraction = (1 + Math.cos(phaseAngle)) / 2;
    // At Earth, +y puts Venus clockwise (west) from the ray toward the Sun.
    const signedElongationDeg = conjunction ? 0 : Math.atan2(-venus.y, 1 - venus.x) / rad;
    const sky = conjunction ? 'conjunction' : signedElongationDeg > 0 ? 'evening' : 'morning';
    const angularDiameterArcsec = angularDiameter(distanceAU);
    return {
      angle, venus, distanceAU, phaseAngleDeg: phaseAngle / rad, fraction,
      signedElongationDeg, elongationDeg: Math.abs(signedElongationDeg),
      angularDiameterArcsec, diameterRatio: angularDiameterArcsec / largestDiameter,
      brightSide: conjunction ? 'none' : sky === 'evening' ? 'right' : 'left',
      sky, conjunction
    };
  }

  const geometry = Object.freeze({calculate, presets, orbitRadiusAU});
  if (typeof window !== 'undefined') window.VenusGeometry = geometry;
  if (typeof module !== 'undefined') module.exports = geometry;
})();
