const express = require("express");
const {
  verifyToken,
  authorize,
} = require("../middleware/authorize.middleware");
const {
  createAppointment,
  getAllAvailability,
  getAllAppointment,
  putAppointment,
  putAppointmentStatus,
  assignNurses,
} = require("../controllers/appointments/appointment.controller");

const router = express.Router();

router.get("/availability", getAllAvailability);

router.post("/", verifyToken, authorize("patient"), createAppointment);
router.post("/front-desk", verifyToken, authorize("receptionist"), createAppointment);

router.get("/", verifyToken, getAllAppointment);

router.patch("/:id/cancel", verifyToken, putAppointment);

router.patch(
  "/:id/status",
  verifyToken,
  authorize("admin", "doctor", "receptionist"),
  putAppointmentStatus,
);
router.patch('/:id/nurses', verifyToken, authorize('admin'), assignNurses);

module.exports = router;
