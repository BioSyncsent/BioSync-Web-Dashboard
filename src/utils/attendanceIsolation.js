// Historical institutional attendance rows may omit both demonstration markers.
export function isInstitutionalAttendanceRecord(record) {
  return record?.simulation !== true && record?.hardwareSource !== "ESP32_SIMULATION";
}

export function isInstitutionalAttendanceDocument(snapshot) {
  return isInstitutionalAttendanceRecord(snapshot.data());
}
