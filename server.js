const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
dotenv.config();
const connectDB = require('./configs/database');
const authRoutes = require('./routes/auth.routes');
const doctorsRoutes = require('./routes/doctors.routes');
const appointmentsRoutes = require('./routes/appointments.routes');
const medicalRecordsRoutes = require('./routes/medical-records.routes');
const prescriptionsRoutes = require('./routes/prescriptions.routes');
const labOrdersRoutes = require('./routes/lab-orders.routes');
const nursingRoutes = require('./routes/nursing.routes');
const staffRoutes = require('./routes/staff.routes');
const paymentsRoutes = require('./routes/payments.routes');
const patientsRoutes = require('./routes/patients.routes');
const cookieParser = require("cookie-parser");
const app = express();
const PORT = process.env.PORT || 3000;

app.use(cookieParser());
app.use(cors());
app.use(express.json());
app.use('/api/auth', authRoutes);
app.use('/api/doctors', doctorsRoutes);
app.use('/api/appointments', appointmentsRoutes);
app.use('/api/medical-records', medicalRecordsRoutes);
app.use('/api/prescriptions', prescriptionsRoutes);
app.use('/api/lab-orders', labOrdersRoutes);
app.use('/api/nurse', nursingRoutes);
app.use('/api/staff', staffRoutes);
app.use('/api/payments', paymentsRoutes);
app.use('/api/patients', patientsRoutes);

app.get('/', (req, res) => {
  res.send('hello from simple server :)')
})

async function startServer() {
  await connectDB();
  app.listen(PORT, () => {
    console.log(`Server running is MediBook ${PORT}`);
  });
}

startServer();
