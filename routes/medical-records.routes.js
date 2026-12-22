const express = require("express");
const { verifyToken, authorize } = require("../middleware/authorize.middleware");
const {
  getMedicalRecords,
  getMedicalRecordById,
  updateMedicalRecordAdminStatus,
  getPatientProfile,
  updatePatientProfile,
  getPatientVisits,
  getPatientRecord,
  getPatientPrescriptions,
  getPatientLabResults,
  getDoctorPatientHistory,
  completeDoctorVisit,
  amendDoctorRecord,
} = require("../controllers/medical-records/medical-record.controller");

const router = express.Router();

router.get("/patient/me", verifyToken, authorize("patient"), getPatientProfile);
router.patch("/patient/me", verifyToken, authorize("patient"), updatePatientProfile);
router.get("/patient/me/visits", verifyToken, authorize("patient"), getPatientVisits);
router.get("/patient/me/prescriptions", verifyToken, authorize("patient"), getPatientPrescriptions);
router.get("/patient/me/lab-results", verifyToken, authorize("patient"), getPatientLabResults);
router.get("/patient/me/records/:id", verifyToken, authorize("patient"), getPatientRecord);

router.post("/doctor/appointments/:appointmentId/complete", verifyToken, authorize("doctor"), completeDoctorVisit);
router.get("/doctor/patients/:patientId/history", verifyToken, authorize("doctor"), getDoctorPatientHistory);
router.patch("/doctor/:id/amend", verifyToken, authorize("doctor"), amendDoctorRecord);

router.use(verifyToken, authorize("admin"));
router.get("/", getMedicalRecords);
router.get("/:id", getMedicalRecordById);
router.patch("/:id/admin-status", updateMedicalRecordAdminStatus);

module.exports = router;
