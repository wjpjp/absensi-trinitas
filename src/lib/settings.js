import db from '../db.js';

export function getSettingsRow() {
  return db.prepare('SELECT * FROM settings WHERE id = 1').get();
}

export function getSettings() {
  const row = getSettingsRow();
  return {
    schoolName: row.school_name,
    address: row.address,
    latitude: row.latitude,
    longitude: row.longitude,
    radiusM: row.radius_m,
    startTime: row.start_time,
    maxAccuracyM: row.max_accuracy_m,
    updatedAt: row.updated_at
  };
}

export function getPublicSettings() {
  const s = getSettings();
  return {
    name: s.schoolName,
    address: s.address,
    latitude: s.latitude,
    longitude: s.longitude,
    radiusM: s.radiusM,
    startTime: s.startTime,
    maxAccuracyM: s.maxAccuracyM
  };
}

export function saveSettings(input) {
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE settings SET
      school_name = ?,
      address = ?,
      latitude = ?,
      longitude = ?,
      radius_m = ?,
      start_time = ?,
      max_accuracy_m = ?,
      updated_at = ?
    WHERE id = 1
  `).run(
    input.schoolName,
    input.address,
    input.latitude,
    input.longitude,
    input.radiusM,
    input.startTime,
    input.maxAccuracyM,
    now
  );
  return getSettings();
}
