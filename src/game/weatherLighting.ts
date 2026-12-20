import * as THREE from 'three';
import type { WeatherMode } from '../types/game';

export interface WeatherLightingState {
  fogColorHex: number;
  fogDensity: number;
  skyTintHex: number;
  hemiSkyColorHex: number;
  hemiGroundColorHex: number;
  hemiIntensity: number;
  sunColorHex: number;
  sunIntensity: number;
  sunPosition: { x: number; y: number; z: number };
  sunDiscOpacity: number;
  sunDiscScale: number;
  rimColorHex: number;
  rimIntensity: number;
  floodlightColorHex: number;
  floodlightIntensity: number;
  lampEmissiveColorHex: number;
  lampEmissiveIntensity: number;
  beamColorHex: number;
  beamOpacity: number;
  starOpacity: number;
  outerGroundColorHex: number;
  pitchTintHex: number;
  pitchRoughness: number;
  pitchMetalness: number;
  exposure: number;
}

function lerpNum(a: number, b: number, alpha: number): number {
  return a + (b - a) * alpha;
}

const _colA = new THREE.Color();
const _colB = new THREE.Color();

function lerpColorHex(fromHex: number, toHex: number, alpha: number): number {
  _colA.setHex(fromHex);
  _colB.setHex(toHex);
  _colA.lerp(_colB, alpha);
  return _colA.getHex();
}

export function getTargetLightingForWeather(
  weather: WeatherMode,
  matchProgress = 0,
): WeatherLightingState {
  const prog = Math.max(0, Math.min(1, Number.isFinite(matchProgress) ? matchProgress : 0));

  switch (weather) {
    case 'DAY': {
      // Sun glides gracefully westward as the match progresses from kickoff to 90'
      const sunX = lerpNum(46, 16, prog);
      const sunY = lerpNum(68, 52, prog);
      const sunZ = lerpNum(44, 38, prog);
      return {
        fogColorHex: lerpColorHex(0x9bc4eb, 0xb8d6f0, prog),
        fogDensity: 0.0014,
        skyTintHex: 0xffffff,
        hemiSkyColorHex: 0xd4eaff,
        hemiGroundColorHex: 0x163d20,
        hemiIntensity: 0.82,
        sunColorHex: lerpColorHex(0xfff5e0, 0xffdfb4, prog * 0.45),
        sunIntensity: lerpNum(2.35, 2.15, prog),
        sunPosition: { x: sunX, y: sunY, z: sunZ },
        sunDiscOpacity: 0.85,
        sunDiscScale: 1.0,
        rimColorHex: 0xd6e9ff,
        rimIntensity: 0.84,
        floodlightColorHex: 0xfff5e0,
        floodlightIntensity: 0.06,
        lampEmissiveColorHex: 0xdce7f5,
        lampEmissiveIntensity: 0.08,
        beamColorHex: 0xfff5d6,
        beamOpacity: 0.0,
        starOpacity: 0.0,
        outerGroundColorHex: 0x142619,
        pitchTintHex: 0xdff7e4,
        pitchRoughness: 0.86,
        pitchMetalness: 0.01,
        exposure: 0.96,
      };
    }

    case 'SUNSET': {
      // Low golden sun dips toward horizon while corner stadium floodlights power up!
      const sunX = lerpNum(-60, -76, prog);
      const sunY = lerpNum(34, 17, prog);
      const sunZ = lerpNum(42, 34, prog);
      return {
        fogColorHex: lerpColorHex(0x6d473c, 0x2f2338, prog),
        fogDensity: lerpNum(0.0018, 0.0022, prog),
        skyTintHex: lerpColorHex(0xffc99e, 0xbb8798, prog),
        hemiSkyColorHex: lerpColorHex(0xffd2a8, 0xd89eb6, prog),
        hemiGroundColorHex: 0x19381f,
        hemiIntensity: lerpNum(0.84, 0.78, prog),
        sunColorHex: lerpColorHex(0xffb16b, 0xff7b47, prog),
        sunIntensity: lerpNum(2.15, 1.65, prog),
        sunPosition: { x: sunX, y: sunY, z: sunZ },
        sunDiscOpacity: 0.95,
        sunDiscScale: 1.38,
        rimColorHex: 0x96b8e6,
        rimIntensity: lerpNum(0.95, 1.15, prog),
        floodlightColorHex: 0xffe4b8,
        floodlightIntensity: lerpNum(0.45, 0.88, prog),
        lampEmissiveColorHex: 0xffe7bd,
        lampEmissiveIntensity: lerpNum(1.15, 2.15, prog),
        beamColorHex: 0xffe6ba,
        beamOpacity: lerpNum(0.014, 0.032, prog),
        starOpacity: lerpNum(0.08, 0.42, prog),
        outerGroundColorHex: 0x16201a,
        pitchTintHex: lerpColorHex(0xe2f4da, 0xd4c2af, prog),
        pitchRoughness: 0.84,
        pitchMetalness: 0.02,
        exposure: 0.98,
      };
    }

    case 'NIGHT': {
      return {
        fogColorHex: 0x0a1624,
        fogDensity: 0.0019,
        skyTintHex: 0x1e324f,
        hemiSkyColorHex: 0x95bdf0,
        hemiGroundColorHex: 0x16331e,
        hemiIntensity: 0.80,
        sunColorHex: 0xcfe2ff,
        sunIntensity: 1.48, // Moonlight + high overhead bowl ambient
        sunPosition: { x: 38, y: 66, z: 46 },
        sunDiscOpacity: 0.08,
        sunDiscScale: 0.75,
        rimColorHex: 0xc2dcff,
        rimIntensity: 1.30,
        floodlightColorHex: 0xfff1d6,
        floodlightIntensity: 1.40,
        lampEmissiveColorHex: 0xfff2d6,
        lampEmissiveIntensity: 2.85,
        beamColorHex: 0xfff5d6,
        beamOpacity: 0.032,
        starOpacity: 0.88,
        outerGroundColorHex: 0x0b1418,
        pitchTintHex: 0x8ad096,
        pitchRoughness: 0.76,
        pitchMetalness: 0.02,
        exposure: 0.95,
      };
    }

    case 'RAIN': {
      return {
        fogColorHex: 0x121f2e,
        fogDensity: 0.0042,
        skyTintHex: 0x324760,
        hemiSkyColorHex: 0x7da2c8,
        hemiGroundColorHex: 0x1a3822,
        hemiIntensity: 0.80,
        sunColorHex: 0xbfd8f5,
        sunIntensity: 1.48,
        sunPosition: { x: 34, y: 62, z: 42 },
        sunDiscOpacity: 0.0,
        sunDiscScale: 0.6,
        rimColorHex: 0xc2dcff,
        rimIntensity: 1.18,
        floodlightColorHex: 0xcce3ff,
        floodlightIntensity: 1.28,
        lampEmissiveColorHex: 0xdbeeff,
        lampEmissiveIntensity: 2.45,
        beamColorHex: 0xcbe4ff,
        beamOpacity: 0.048,
        starOpacity: 0.0,
        outerGroundColorHex: 0x111d18,
        pitchTintHex: 0x8cc79d,
        pitchRoughness: 0.34, // Glossy wet floodlit turf reflection
        pitchMetalness: 0.16,
        exposure: 1.05,
      };
    }

    case 'SNOW': {
      return {
        fogColorHex: 0xcbd5e1,
        fogDensity: 0.0092,
        skyTintHex: 0xdbe7f3,
        hemiSkyColorHex: 0xe2e8f0,
        hemiGroundColorHex: 0x94a3b8,
        hemiIntensity: 1.25,
        sunColorHex: 0xf4f9ff,
        sunIntensity: 1.75,
        sunPosition: { x: 30, y: 54, z: 40 },
        sunDiscOpacity: 0.18,
        sunDiscScale: 1.1,
        rimColorHex: 0xd6e9ff,
        rimIntensity: 0.92,
        floodlightColorHex: 0xfff3d9,
        floodlightIntensity: 0.56,
        lampEmissiveColorHex: 0xfff3d9,
        lampEmissiveIntensity: 1.25,
        beamColorHex: 0xf1f5f9,
        beamOpacity: 0.02,
        starOpacity: 0.0,
        outerGroundColorHex: 0x64748b,
        pitchTintHex: 0xdbeafe,
        pitchRoughness: 0.90,
        pitchMetalness: 0.02,
        exposure: 1.04,
      };
    }
  }
}

export function cloneLightingState(src: WeatherLightingState): WeatherLightingState {
  return {
    ...src,
    sunPosition: { ...src.sunPosition },
  };
}

/**
 * Smoothly interpolates active lighting, sky dome tint, corner floodlight towers,
 * volumetric cones, fog, and wet pitch specular toward target state without heap churn.
 */
export function stepLightingTransition(
  current: WeatherLightingState,
  target: WeatherLightingState,
  dt: number,
  speed = 3.4,
): WeatherLightingState {
  const alpha = 1 - Math.exp(-speed * Math.max(0.001, dt));

  current.fogColorHex = lerpColorHex(current.fogColorHex, target.fogColorHex, alpha);
  current.fogDensity = lerpNum(current.fogDensity, target.fogDensity, alpha);
  current.skyTintHex = lerpColorHex(current.skyTintHex, target.skyTintHex, alpha);

  current.hemiSkyColorHex = lerpColorHex(current.hemiSkyColorHex, target.hemiSkyColorHex, alpha);
  current.hemiGroundColorHex = lerpColorHex(current.hemiGroundColorHex, target.hemiGroundColorHex, alpha);
  current.hemiIntensity = lerpNum(current.hemiIntensity, target.hemiIntensity, alpha);

  current.sunColorHex = lerpColorHex(current.sunColorHex, target.sunColorHex, alpha);
  current.sunIntensity = lerpNum(current.sunIntensity, target.sunIntensity, alpha);
  current.sunPosition.x = lerpNum(current.sunPosition.x, target.sunPosition.x, alpha);
  current.sunPosition.y = lerpNum(current.sunPosition.y, target.sunPosition.y, alpha);
  current.sunPosition.z = lerpNum(current.sunPosition.z, target.sunPosition.z, alpha);
  current.sunDiscOpacity = lerpNum(current.sunDiscOpacity, target.sunDiscOpacity, alpha);
  current.sunDiscScale = lerpNum(current.sunDiscScale, target.sunDiscScale, alpha);

  current.rimColorHex = lerpColorHex(current.rimColorHex, target.rimColorHex, alpha);
  current.rimIntensity = lerpNum(current.rimIntensity, target.rimIntensity, alpha);

  current.floodlightColorHex = lerpColorHex(current.floodlightColorHex, target.floodlightColorHex, alpha);
  current.floodlightIntensity = lerpNum(current.floodlightIntensity, target.floodlightIntensity, alpha);
  current.lampEmissiveColorHex = lerpColorHex(current.lampEmissiveColorHex, target.lampEmissiveColorHex, alpha);
  current.lampEmissiveIntensity = lerpNum(current.lampEmissiveIntensity, target.lampEmissiveIntensity, alpha);
  current.beamColorHex = lerpColorHex(current.beamColorHex, target.beamColorHex, alpha);
  current.beamOpacity = lerpNum(current.beamOpacity, target.beamOpacity, alpha);

  current.starOpacity = lerpNum(current.starOpacity, target.starOpacity, alpha);
  current.outerGroundColorHex = lerpColorHex(current.outerGroundColorHex, target.outerGroundColorHex, alpha);
  current.pitchTintHex = lerpColorHex(current.pitchTintHex, target.pitchTintHex, alpha);
  current.pitchRoughness = lerpNum(current.pitchRoughness, target.pitchRoughness, alpha);
  current.pitchMetalness = lerpNum(current.pitchMetalness, target.pitchMetalness, alpha);
  current.exposure = lerpNum(current.exposure, target.exposure, alpha);

  return current;
}
