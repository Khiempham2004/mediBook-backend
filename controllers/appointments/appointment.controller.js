const appointmentModel = require('../../models/appointment.model.js');
const User = require('../../models/auth.model.js');
const mongoose = require('mongoose');

const MORNING_SLOTS = ['08:00', '08:30', '09:00', '09:30', '10:00', '10:30', '11:00', '11:30'];
const AFTERNOON_SLOTS = ['13:00', '13:30', '14:00', '14:30', '15:00', '15:30', '16:00', '16:30'];
const ALL_SLOTS = [...MORNING_SLOTS, ...AFTERNOON_SLOTS];

function validClinicDate(date) {
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
    const [year, month, day] = date.split('-').map(Number);
    const calendarDate = new Date(Date.UTC(year, month - 1, day));
    return calendarDate.toISOString().slice(0, 10) === date && calendarDate.getUTCDay() !== 0;
}

function isPastSlot(date, time) {
    const slotTime = new Date(`${date}T${time}:00+07:00`).getTime();
    return !Number.isFinite(slotTime) || slotTime <= Date.now();
}

const getAllAvailability = async (req, res) => {
    const { doctorId, date } = req.query;
    if (!mongoose.isValidObjectId(doctorId) || !validClinicDate(date)) {
        return res.status(400).json({ success: false, message: 'Bác sĩ hoặc ngày khám không hợp lệ.' });
    }
    try {
        const doctor = await User.findOne({
            _id: doctorId,
            role: 'doctor',
            isActive: { $ne: false },
        }).select('_id');
        if (!doctor) return res.status(404).json({ success: false, message: 'Không tìm thấy bác sĩ.' });

        const taken = await appointmentModel
            .find({
                doctor: doctorId,
                date,
                status: { $in: ['pending', 'confirmed', 'checked_in'] },
            })
            .select('time -_id')
            .lean();
        const takenTimes = new Set(taken.map((appointment) => appointment.time));
        const slots = ALL_SLOTS.map((time) => ({
            time,
            available: !takenTimes.has(time) && !isPastSlot(date, time),
        }));
        return res.json({ success: true, data: slots });
    } catch (error) {
        console.error('Load availability failed:', error.message);
        return res.status(500).json({ success: false, message: 'Không thể tải giờ khám.' });
    }
};

const createAppointment = async (req, res) => {
    if (!["patient" , "receptionist"].includes(req.user.role)) {
        return res.status(400).json({
            success : false,
            message : "Bạn không có quyền đặt lịch khám."
        })
    } 
    const patientId = req.user.role === 'receptionist' ? req.body.patientId : req.user._id;
    const doctorId = typeof req.body.doctorId === 'string' ? req.body.doctorId : '';
    const date = typeof req.body.date === 'string' ? req.body.date : '';
    const time = typeof req.body.time === 'string' ? req.body.time : '';
    const reason = typeof req.body.reason === 'string' ? req.body.reason.trim() : '';

    if (!mongoose.isValidObjectId(doctorId)) {
        return res.status(400).json({ success: false, message: 'Vui lòng chọn bác sĩ hợp lệ.' });
    }
    if (
        !mongoose.isValidObjectId(patientId) ||
        (req.user.role === 'receptionist' &&
            !(await User.exists({ _id: patientId, role: 'patient', isActive: { $ne: false } })))
    ) {
        return res.status(400).json({ success: false, message: 'Vui lòng chọn bệnh nhân hợp lệ.' });
    }
    if (!validClinicDate(date) || !ALL_SLOTS.includes(time) || isPastSlot(date, time)) {
        return res.status(400).json({ success: false, message: 'Ngày hoặc giờ khám không hợp lệ.' });
    }
    if (reason.length > 1000) {
        return res.status(400).json({ success: false, message: 'Lý do khám tối đa 1000 ký tự.' });
    }

    try {
        const doctor = await User.findOne({
            _id: doctorId,
            role: 'doctor',
            isActive: { $ne: false },
        }).select('specialty');
        if (!doctor)
            return res.status(404).json({
                success: false,
                message: 'Bác sĩ không tồn tại hoặc không hoạt động.',
            });

        const activeSlot = `${doctorId}:${date}:${time}`;
        const appointment = await appointmentModel.create({
            patient: patientId,
            doctor: doctor._id,
            date,
            time,
            specialty: doctor.specialty || '',
            reason,
            activeSlot,
            bookedBy: req.user.role === 'receptionist' ? req.user._id : undefined,
        });
        await appointment.populate([
            { path: 'patient', select: 'name email' },
            { path: 'doctor', select: 'name specialty' },
        ]);
        return res.status(201).json({
            success: true,
            message: 'Đã gửi yêu cầu đặt lịch. Vui lòng chờ quản trị viên xác nhận.',
            data: appointment,
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: 'Khung giờ này vừa được đặt. Vui lòng chọn giờ khác.',
            });
        }
        console.error('Create appointment failed:', error.message);
        return res.status(500).json({ success: false, message: 'Không thể tạo lịch khám lúc này.' });
    }
};

const getAllAppointment = async (req, res) => {
    try {
        // const filter =
        //     req.user.role === "admin"
        //         ? {}
        //         : req.user.role === "doctor"
        //             ? { doctor: req.user._id }
        //             : req.user.role === "nurse"
        //                 ? { assignedNurses: req.user._id }
        //             : req.user.role === "receptionist"
        //                 ? {}
        //             : { patient: req.user._id };
        const userId = req.user._id;
        const role = req.user.role;

        // Điều kiện phân quyền cố định theo tài khoản
        const filter = {};

        if (role === 'admin') {
            // Admin xem toàn bộ lịch
        } else if (role === 'doctor') {
            filter.doctor = userId;
        } else if (role === 'nurse') {
            filter.assignedNurses = userId;
        } else if (role === 'receptionist') {
            // Lễ tân xem toàn bộ lịch
        } else if (role === 'patient') {
            filter.patient = userId;
        } else {
            return res.status(403).json({
                success: false,
                message: 'Bạn không có quyền xem lịch khám.',
            });
        }
        const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
        const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));
        const search =
            typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 100) : '';
        const status = typeof req.query.status === 'string' ? req.query.status : '';
        const date = typeof req.query.date === 'string' ? req.query.date : '';
        const validStatuses = [
            'pending',
            'confirmed',
            'checked_in',
            'cancelled',
            'completed',
            'no_show',
        ];
        if (status && !validStatuses.includes(status)) {
            return res
                .status(400)
                .json({ success: false, message: 'Trạng thái lịch khám không hợp lệ.' });
        }
        if (status) {
            filter.status = status;
        }
        if (date) {
            if (!/^\d{4}-\d{2}-\d{2}$/.test(date))
                return res.status(400).json({ success: false, message: 'Ngày khám không hợp lệ.' });
            filter.date = date;
        }
        if (search) {
            const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const matchingUsers = await User.find({
                name: { $regex: escaped, $options: 'i' },
                role: { $in: ['patient', 'doctor'] },
            })
                .select('_id')
                .lean();
            const matchingPatients = await User.find({
                email: { $regex: escaped, $options: 'i' },
                role: 'patient',
            })
                .select('_id')
                .lean();
            const userIds = [...matchingUsers, ...matchingPatients].map((user) => user._id);
            filter.$or = [
                { patient: { $in: userIds } },
                { doctor: { $in: userIds } },
                { specialty: { $regex: escaped, $options: 'i' } },
                { reason: { $regex: escaped, $options: 'i' } },
            ];
        }
        const [appointments, total] = await Promise.all([
            appointmentModel
                .find(filter)
                .populate(
                    'patient',
                    req.user.role === 'receptionist' || req.user.role === 'nurse'
                        ? 'name email phone'
                        : 'name email phone dateOfBirth gender',
                )
                .populate('doctor', 'name specialty consultationFee')
                .populate('assignedNurses', 'name email')
                .sort({ date: 1, time: 1, createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            appointmentModel.countDocuments(filter),
        ]);
        return res.json({
            success: true,
            data: appointments,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        });
    } catch (error) {
        console.error('Load appointments failed:', error.message);
        return res.status(500).json({ success: false, message: 'Không thể tải lịch khám.' });
    }
};

const putAppointment = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ success: false, message: 'Mã lịch khám không hợp lệ.' });
    }
    try {
        const appointment = await appointmentModel.findById(req.params.id);
        if (!appointment)
            return res.status(404).json({ success: false, message: 'Không tìm thấy lịch khám.' });
        const isOwner = appointment.patient.toString() === req.user._id.toString();
        if (!isOwner && req.user.role !== 'admin') {
            return res.status(403).json({ success: false, message: 'Bạn không có quyền hủy lịch này.' });
        }
        if (!['pending', 'confirmed'].includes(appointment.status)) {
            return res.status(409).json({ success: false, message: 'Lịch khám này không thể hủy.' });
        }
        appointment.status = 'cancelled';
        appointment.activeSlot = undefined;
        await appointment.save();
        return res.json({
            success: true,
            message: 'Đã hủy lịch khám.',
            data: appointment,
        });
    } catch (error) {
        console.error('Cancel appointment failed:', error.message);
        return res.status(500).json({ success: false, message: 'Không thể hủy lịch khám.' });
    }
};

const putAppointmentStatus = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ success: false, message: 'Mã lịch khám không hợp lệ.' });
    }
    const nextStatus = req.body.status;
    if (!['confirmed', 'checked_in', 'cancelled', 'no_show', 'completed'].includes(nextStatus)) {
        return res.status(400).json({ success: false, message: 'Trạng thái cập nhật không hợp lệ.' });
    }
    try {
        const appointment = await appointmentModel.findById(req.params.id);
        if (!appointment)
            return res.status(404).json({ success: false, message: 'Không tìm thấy lịch khám.' });
        const isDoctorOwner =
            req.user.role === 'doctor' && appointment.doctor.toString() === req.user._id.toString();
        if (req.user.role === 'doctor' && !isDoctorOwner) {
            return res.status(403).json({
                success: false,
                message: 'Bạn chỉ có thể cập nhật lịch khám của mình.',
            });
        }

        const allowedTransitions =
            req.user.role === 'admin'
                ? { pending: ['confirmed', 'cancelled'], confirmed: ['cancelled', 'no_show'] }
                : req.user.role === 'receptionist'
                    ? { confirmed: ['checked_in'] }
                    : req.user.role === 'doctor'  
                    ? { confirmed: ['checked_in', 'cancelled', 'no_show'], 
                        checked_in: ['completed'] 
                    }
                    : {}; 
        if (!(allowedTransitions[appointment.status] || []).includes(nextStatus)) {
            return res.status(409).json({
                success: false,
                message: 'Không thể chuyển lịch khám sang trạng thái này.',
            });
        }
        if (nextStatus === 'no_show') {
            const appointmentTime = new Date(
                `${appointment.date}T${appointment.time}:00+07:00`,
            ).getTime();
            if (appointmentTime > Date.now())
                return res
                    .status(409)
                    .json({ success: false, message: 'Chỉ có thể ghi nhận vắng mặt sau giờ hẹn.' });
        }
        appointment.status = nextStatus;
        if (nextStatus === 'checked_in' && req.user.role === 'receptionist')
            appointment.checkedInBy = req.user._id;
        if (nextStatus === 'cancelled') appointment.activeSlot = undefined;
        await appointment.save();
        return res.json({
            success: true,
            message:
                nextStatus === 'checked_in'
                    ? 'Đã xác nhận bệnh nhân đến khám.'
                    : nextStatus === 'cancelled'
                        ? 'Đã hủy buổi khám.'
                        : nextStatus === 'no_show'
                            ? 'Đã ghi nhận bệnh nhân vắng mặt.'
                            : 'Đã cập nhật trạng thái lịch khám.',
            data: appointment,
        });
    } catch (error) {
        console.error('Update appointment failed:', error.message);
        return res.status(500).json({ success: false, message: 'Không thể cập nhật lịch khám.' });
    }
};

const assignNurses = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id))
        return res.status(400).json({ success: false, message: 'Mã lịch khám không hợp lệ.' });
    const nurseIds = req.body.nurseIds;
    if (!Array.isArray(nurseIds) || nurseIds.some((id) => !mongoose.isValidObjectId(id)))
        return res.status(400).json({ success: false, message: 'Danh sách điều dưỡng không hợp lệ.' });
    const uniqueIds = [...new Set(nurseIds.map(String))];
    if (uniqueIds.length > 10)
        return res
            .status(400)
            .json({ success: false, message: 'Mỗi lịch khám được phân công tối đa 10 điều dưỡng.' });
    const activeNurses = await User.countDocuments({
        _id: { $in: uniqueIds },
        role: 'nurse',
        isActive: { $ne: false },
    });
    if (activeNurses !== uniqueIds.length)
        return res
            .status(400)
            .json({ success: false, message: 'Có tài khoản điều dưỡng không hợp lệ hoặc đã khóa.' });
    const appointment = await appointmentModel
        .findByIdAndUpdate(req.params.id, { $set: { assignedNurses: uniqueIds } }, { new: true })
        .populate('patient', 'name email phone dateOfBirth gender')
        .populate('doctor', 'name specialty')
        .populate('assignedNurses', 'name email phone');
    if (!appointment)
        return res.status(404).json({ success: false, message: 'Không tìm thấy lịch khám.' });
    return res.json({ success: true, data: appointment });
};
module.exports = {
    getAllAvailability,
    createAppointment,
    getAllAppointment,
    putAppointment,
    putAppointmentStatus,
    assignNurses,
};
