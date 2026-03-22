const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const FDPAttended = require('../models/FDPAttended');
const FDPOrganized = require('../models/FDPOrganized');
const Seminar = require('../models/Seminar');
const ABL = require('../models/ABL');
const JointTeaching = require('../models/JointTeaching');
const AdjunctFaculty = require('../models/AdjunctFaculty');
const Notification = require('../models/Notification');
const FDPReimbursement = require('../models/FDPReimbursement');
const Achievement = require('../models/Achievement');
const Internship = require('../models/Internship');
const UpcomingEvent = require('../models/UpcomingEvent');
const SystemSettings = require('../models/SystemSettings');
const IndustryCollaboration = require('../models/IndustryCollaboration');
const User = require('../models/User');

// Middleware to conditionally auto-approve activities
const checkAutoApprove = async (req, res, next) => {
  try {
    const settings = await SystemSettings.findOne();
    if (settings && settings.autoApproveAll) {
      req.body.status = 'approved';
    }
  } catch (error) {
    console.error('Error fetching SystemSettings for auto-approval:', error);
  }
  next();
};

// Configure multer for file uploads
const uploadsDir = path.join(__dirname, '../uploads/certificates');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    cb(null, 'certificate-' + uniqueSuffix + ext);
  }
});

const fileFilter = (req, file, cb) => {
  const allowedTypes = /jpeg|jpg|png|pdf|docx/;
  const ext = path.extname(file.originalname).toLowerCase();
  const extname = allowedTypes.test(ext);
  const mimetype = file.mimetype === 'application/pdf' ||
    file.mimetype === 'image/jpeg' ||
    file.mimetype === 'image/jpg' ||
    file.mimetype === 'image/png' ||
    file.mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

  if (extname && mimetype) {
    return cb(null, true);
  } else {
    cb(new Error('Only PDF, JPEG, JPG, PNG, and DOCX files are allowed (max 10MB)!'), false);
  }
};

const upload = multer({
  storage: storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: fileFilter
});

// Middleware to get faculty ID from headers
const getFacultyId = (req, res, next) => {
  req.facultyId = req.headers['user-id'] || req.body.facultyId;
  if (!req.facultyId) {
    return res.status(401).json({ error: 'Unauthorized - Faculty ID required' });
  }
  next();
};

// ========== FDP Attended Routes ==========
router.get('/fdp/attended', getFacultyId, async (req, res) => {
  try {
    const records = await FDPAttended.find({ facultyId: req.facultyId }).sort({ createdAt: -1 });
    res.json(records);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/fdp/attended', getFacultyId, upload.single('certificate'), checkAutoApprove, async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Certificate is mandatory. Please upload a PDF, JPG, PNG, or DOCX file.' });
    }
    const { fromDate, toDate } = req.body;
    if (!fromDate || !toDate) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(400).json({ error: 'From date and To date are required.' });
    }
    const from = new Date(fromDate);
    const to = new Date(toDate);
    if (to < from) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(400).json({ error: 'To date must be on or after From date.' });
    }
    const recordData = {
      ...req.body,
      fromDate: from,
      toDate: to,
      facultyId: req.facultyId,
      certificate: `/uploads/certificates/${req.file.filename}`,
    };
    const record = new FDPAttended(recordData);
    await record.save();
    res.status(201).json(record);
  } catch (error) {
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    res.status(500).json({ error: error.message });
  }
});

router.put('/fdp/attended/:id', getFacultyId, upload.single('certificate'), async (req, res) => {
  try {
    const oldRecord = await FDPAttended.findOne({ _id: req.params.id, facultyId: req.facultyId });
    if (!oldRecord) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(404).json({ error: 'Record not found' });
    }
    const updateData = { ...req.body, updatedAt: Date.now() };
    if (req.file) {
      updateData.certificate = `/uploads/certificates/${req.file.filename}`;
      if (oldRecord.certificate) {
        const oldPath = path.join(__dirname, '..', oldRecord.certificate);
        if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      }
    } else if (!oldRecord.certificate) {
      return res.status(400).json({ error: 'Certificate is mandatory. Please upload a PDF, JPG, PNG, or DOCX file.' });
    }
    const { fromDate, toDate } = req.body;
    if (fromDate && toDate) {
      const from = new Date(fromDate);
      const to = new Date(toDate);
      if (to < from) {
        if (req.file) fs.unlinkSync(req.file.path);
        return res.status(400).json({ error: 'To date must be on or after From date.' });
      }
      updateData.fromDate = from;
      updateData.toDate = to;
    }
    const record = await FDPAttended.findOneAndUpdate(
      { _id: req.params.id, facultyId: req.facultyId },
      updateData,
      { new: true }
    );
    res.json(record);
  } catch (error) {
    if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
    res.status(500).json({ error: error.message });
  }
});

router.delete('/fdp/attended/:id', getFacultyId, async (req, res) => {
  try {
    const record = await FDPAttended.findOneAndDelete({
      _id: req.params.id,
      facultyId: req.facultyId,
    });
    if (!record) {
      return res.status(404).json({ error: 'Record not found' });
    }
    res.json({ message: 'Record deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ========== FDP Organized Routes ==========
router.get('/fdp/organized', getFacultyId, async (req, res) => {
  try {
    const records = await FDPOrganized.find({ facultyId: req.facultyId }).sort({ createdAt: -1 });
    res.json(records);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/fdp/organized', getFacultyId, upload.single('certificate'), checkAutoApprove, async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Certificate is mandatory. Please upload a PDF, JPG, PNG, or DOCX file.' });
    }
    const { fromDate, toDate } = req.body;
    if (!fromDate || !toDate) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(400).json({ error: 'From date and To date are required.' });
    }
    const from = new Date(fromDate);
    const to = new Date(toDate);
    if (to < from) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(400).json({ error: 'To date must be on or after From date.' });
    }
    const recordData = {
      ...req.body,
      fromDate: from,
      toDate: to,
      facultyId: req.facultyId,
      certificate: `/uploads/certificates/${req.file.filename}`,
    };
    const record = new FDPOrganized(recordData);
    await record.save();
    res.status(201).json(record);
  } catch (error) {
    if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
    res.status(500).json({ error: error.message });
  }
});

router.put('/fdp/organized/:id', getFacultyId, upload.single('certificate'), async (req, res) => {
  try {
    const oldRecord = await FDPOrganized.findOne({ _id: req.params.id, facultyId: req.facultyId });
    if (!oldRecord) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(404).json({ error: 'Record not found' });
    }
    const updateData = { ...req.body, updatedAt: Date.now() };
    if (req.file) {
      updateData.certificate = `/uploads/certificates/${req.file.filename}`;
      if (oldRecord.certificate) {
        const oldPath = path.join(__dirname, '..', oldRecord.certificate);
        if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      }
    } else if (!oldRecord.certificate) {
      return res.status(400).json({ error: 'Certificate is mandatory. Please upload a PDF, JPG, PNG, or DOCX file.' });
    }
    const { fromDate, toDate } = req.body;
    if (fromDate && toDate) {
      const from = new Date(fromDate);
      const to = new Date(toDate);
      if (to < from) {
        if (req.file) fs.unlinkSync(req.file.path);
        return res.status(400).json({ error: 'To date must be on or after From date.' });
      }
      updateData.fromDate = from;
      updateData.toDate = to;
    }
    const record = await FDPOrganized.findOneAndUpdate(
      { _id: req.params.id, facultyId: req.facultyId },
      updateData,
      { new: true }
    );
    res.json(record);
  } catch (error) {
    if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
    res.status(500).json({ error: error.message });
  }
});

router.delete('/fdp/organized/:id', getFacultyId, async (req, res) => {
  try {
    const record = await FDPOrganized.findOneAndDelete({
      _id: req.params.id,
      facultyId: req.facultyId,
    });
    if (!record) {
      return res.status(404).json({ error: 'Record not found' });
    }
    res.json({ message: 'Record deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ========== Seminar Routes ==========
router.get('/seminars', getFacultyId, async (req, res) => {
  try {
    const records = await Seminar.find({ facultyId: req.facultyId }).sort({ createdAt: -1 });
    res.json(records);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/seminars', getFacultyId, upload.single('certificate'), checkAutoApprove, async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Certificate is mandatory. Please upload a PDF, JPG, PNG, or DOCX file.' });
    }

    const { attendees } = req.body;
    const attendeesCount = parseInt(attendees) || 0;

    if (attendeesCount <= 0) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(400).json({ error: 'Attendees count must be greater than zero.' });
    }

    const recordData = {
      ...req.body,
      facultyId: req.facultyId,
      attendees: attendeesCount,
      certificate: `/uploads/certificates/${req.file.filename}`,
    };

    const record = new Seminar(recordData);
    await record.save();
    res.status(201).json(record);
  } catch (error) {
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    res.status(500).json({ error: error.message });
  }
});

router.put('/seminars/:id', getFacultyId, upload.single('certificate'), async (req, res) => {
  try {
    const oldRecord = await Seminar.findOne({ _id: req.params.id, facultyId: req.facultyId });
    if (!oldRecord) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(404).json({ error: 'Record not found' });
    }

    const updateData = {
      ...req.body,
      updatedAt: Date.now()
    };

    // Validate attendees count if provided
    if (req.body.attendees !== undefined) {
      const attendeesCount = parseInt(req.body.attendees) || 0;
      if (attendeesCount <= 0) {
        if (req.file) fs.unlinkSync(req.file.path);
        return res.status(400).json({ error: 'Attendees count must be greater than zero.' });
      }
      updateData.attendees = attendeesCount;
    }

    // If certificate file is uploaded, save the path
    if (req.file) {
      updateData.certificate = `/uploads/certificates/${req.file.filename}`;
      // Delete old certificate if exists
      if (oldRecord.certificate) {
        const oldPath = path.join(__dirname, '..', oldRecord.certificate);
        if (fs.existsSync(oldPath)) {
          fs.unlinkSync(oldPath);
        }
      }
    } else if (!oldRecord.certificate) {
      return res.status(400).json({ error: 'Certificate is mandatory. Please upload a PDF, JPG, PNG, or DOCX file.' });
    }

    const record = await Seminar.findOneAndUpdate(
      { _id: req.params.id, facultyId: req.facultyId },
      updateData,
      { new: true }
    );
    if (!record) {
      if (req.file) {
        fs.unlinkSync(req.file.path);
      }
      return res.status(404).json({ error: 'Record not found' });
    }
    res.json(record);
  } catch (error) {
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    res.status(500).json({ error: error.message });
  }
});

router.delete('/seminars/:id', getFacultyId, async (req, res) => {
  try {
    const record = await Seminar.findOneAndDelete({
      _id: req.params.id,
      facultyId: req.facultyId,
    });
    if (!record) {
      return res.status(404).json({ error: 'Record not found' });
    }
    res.json({ message: 'Record deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ========== ABL Routes ==========
router.get('/abl', getFacultyId, async (req, res) => {
  try {
    const records = await ABL.find({ facultyId: req.facultyId }).sort({ createdAt: -1 });
    res.json(records);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/abl', getFacultyId, upload.single('proofDoc'), checkAutoApprove, async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Proof document is mandatory. Please upload a PDF, JPG, PNG, or DOCX file.' });
    }

    const { fromDate, toDate } = req.body;
    if (!fromDate || !toDate) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(400).json({ error: 'From date and To date are required.' });
    }

    const from = new Date(fromDate);
    const to = new Date(toDate);
    if (to < from) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(400).json({ error: 'To date must be on or after From date.' });
    }

    const recordData = {
      ...req.body,
      fromDate: from,
      toDate: to,
      facultyId: req.facultyId,
      proofDoc: `/uploads/certificates/${req.file.filename}`,
    };

    const record = new ABL(recordData);
    await record.save();
    res.status(201).json(record);
  } catch (error) {
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    res.status(500).json({ error: error.message });
  }
});

router.put('/abl/:id', getFacultyId, upload.single('proofDoc'), async (req, res) => {
  try {
    const oldRecord = await ABL.findOne({ _id: req.params.id, facultyId: req.facultyId });
    if (!oldRecord) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(404).json({ error: 'Record not found' });
    }

    const updateData = { ...req.body, updatedAt: Date.now() };

    if (req.file) {
      updateData.proofDoc = `/uploads/certificates/${req.file.filename}`;
      if (oldRecord.proofDoc) {
        const oldPath = path.join(__dirname, '..', oldRecord.proofDoc);
        if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      }
    } else if (!oldRecord.proofDoc) {
      return res.status(400).json({ error: 'Proof document is mandatory. Please upload a PDF, JPG, PNG, or DOCX file.' });
    }

    const { fromDate, toDate } = req.body;
    if (fromDate && toDate) {
      const from = new Date(fromDate);
      const to = new Date(toDate);
      if (to < from) {
        if (req.file) fs.unlinkSync(req.file.path);
        return res.status(400).json({ error: 'To date must be on or after From date.' });
      }
      updateData.fromDate = from;
      updateData.toDate = to;
    }

    const record = await ABL.findOneAndUpdate(
      { _id: req.params.id, facultyId: req.facultyId },
      updateData,
      { new: true }
    );
    res.json(record);
  } catch (error) {
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    res.status(500).json({ error: error.message });
  }
});

router.delete('/abl/:id', getFacultyId, async (req, res) => {
  try {
    const record = await ABL.findOneAndDelete({
      _id: req.params.id,
      facultyId: req.facultyId,
    });
    if (!record) {
      return res.status(404).json({ error: 'Record not found' });
    }
    res.json({ message: 'Record deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ========== Joint Teaching Routes ==========
router.get('/joint-teaching', getFacultyId, async (req, res) => {
  try {
    const records = await JointTeaching.find({ facultyId: req.facultyId }).sort({ createdAt: -1 });
    res.json(records);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/joint-teaching', getFacultyId, upload.single('certificate'), checkAutoApprove, async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Certificate is mandatory. Please upload a PDF, JPG, PNG, or DOCX file.' });
    }

    const { fromDate, toDate, toBePaid, hours } = req.body;

    // Validate dates
    if (!fromDate || !toDate) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(400).json({ error: 'From date and To date are required.' });
    }

    const from = new Date(fromDate);
    const to = new Date(toDate);
    if (to < from) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(400).json({ error: 'To date must be on or after From date.' });
    }

    // Validate toBePaid is a natural number (positive integer)
    const toBePaidNum = parseFloat(toBePaid);
    if (isNaN(toBePaidNum) || toBePaidNum < 0 || !Number.isInteger(toBePaidNum)) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(400).json({ error: 'To be paid must be a natural number (positive integer).' });
    }

    // Validate hours
    const hoursNum = parseInt(hours);
    if (isNaN(hoursNum) || hoursNum < 1) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(400).json({ error: 'Hours must be at least 1.' });
    }

    const recordData = {
      ...req.body,
      fromDate: from,
      toDate: to,
      hours: hoursNum,
      toBePaid: toBePaidNum,
      facultyId: req.facultyId,
      certificate: `/uploads/certificates/${req.file.filename}`,
    };

    const record = new JointTeaching(recordData);
    await record.save();

    // Notify all admins
    try {
      const admins = await User.find({ role: 'admin' });
      const faculty = await User.findById(req.facultyId);
      for (const admin of admins) {
        await Notification.create({
          recipientId: admin._id,
          sender: 'Faculty System',
          message: `New Joint Teaching record added by ${faculty ? faculty.name : 'a faculty member'} and needs your approval.`,
          type: 'info'
        });
      }
    } catch (notifError) {
      console.error('Error creating admin notifications for Joint Teaching:', notifError);
    }

    res.status(201).json(record);
  } catch (error) {
    if (req.file) {
      fs.unlinkSync(req.file.path);
    }
    res.status(500).json({ error: error.message });
  }
});

router.put('/joint-teaching/:id', getFacultyId, upload.single('certificate'), async (req, res) => {
  try {
    const oldRecord = await JointTeaching.findOne({ _id: req.params.id, facultyId: req.facultyId });
    if (!oldRecord) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(404).json({ error: 'Record not found' });
    }

    const updateData = {
      ...req.body,
      updatedAt: Date.now()
    };

    // If certificate file is uploaded, save the path
    if (req.file) {
      updateData.certificate = `/uploads/certificates/${req.file.filename}`;
      // Delete old certificate if exists
      if (oldRecord.certificate) {
        const oldPath = path.join(__dirname, '..', oldRecord.certificate);
        if (fs.existsSync(oldPath)) {
          fs.unlinkSync(oldPath);
        }
      }
    } else if (!oldRecord.certificate) {
      return res.status(400).json({ error: 'Certificate is mandatory. Please upload a PDF, JPG, PNG, or DOCX file.' });
    }

    const { fromDate, toDate, toBePaid, hours } = req.body;

    // Validate dates if provided
    if (fromDate && toDate) {
      const from = new Date(fromDate);
      const to = new Date(toDate);
      if (to < from) {
        if (req.file) fs.unlinkSync(req.file.path);
        return res.status(400).json({ error: 'To date must be on or after From date.' });
      }
      updateData.fromDate = from;
      updateData.toDate = to;
    }

    // Validate toBePaid if provided
    if (toBePaid !== undefined) {
      const toBePaidNum = parseFloat(toBePaid);
      if (isNaN(toBePaidNum) || toBePaidNum < 0 || !Number.isInteger(toBePaidNum)) {
        if (req.file) fs.unlinkSync(req.file.path);
        return res.status(400).json({ error: 'To be paid must be a natural number (positive integer).' });
      }
      updateData.toBePaid = toBePaidNum;
    }

    // Validate hours if provided
    if (hours !== undefined) {
      const hoursNum = parseInt(hours);
      if (isNaN(hoursNum) || hoursNum < 1) {
        if (req.file) fs.unlinkSync(req.file.path);
        return res.status(400).json({ error: 'Hours must be at least 1.' });
      }
      updateData.hours = hoursNum;
    }

    const record = await JointTeaching.findOneAndUpdate(
      { _id: req.params.id, facultyId: req.facultyId },
      updateData,
      { new: true }
    );
    if (!record) {
      if (req.file) {
        fs.unlinkSync(req.file.path);
      }
      return res.status(404).json({ error: 'Record not found' });
    }
    res.json(record);
  } catch (error) {
    if (req.file) {
      fs.unlinkSync(req.file.path);
    }
    res.status(500).json({ error: error.message });
  }
});

router.delete('/joint-teaching/:id', getFacultyId, async (req, res) => {
  try {
    const record = await JointTeaching.findOneAndDelete({
      _id: req.params.id,
      facultyId: req.facultyId,
    });
    if (!record) {
      return res.status(404).json({ error: 'Record not found' });
    }
    res.json({ message: 'Record deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ========== Adjunct Faculty Routes ==========
router.get('/adjunct', getFacultyId, async (req, res) => {
  try {
    const records = await AdjunctFaculty.find({ facultyId: req.facultyId }).sort({ createdAt: -1 });
    res.json(records);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/adjunct', getFacultyId, upload.single('certificate'), checkAutoApprove, async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Certificate is mandatory. Please upload a PDF, JPG, PNG, or DOCX file.' });
    }

    const { fromDate, toDate } = req.body;
    if (!fromDate || !toDate) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(400).json({ error: 'From date and To date are required.' });
    }

    const from = new Date(fromDate);
    const to = new Date(toDate);
    if (to < from) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(400).json({ error: 'To date must be on or after From date.' });
    }

    const recordData = {
      ...req.body,
      fromDate: from,
      toDate: to,
      facultyId: req.facultyId,
      certificate: `/uploads/certificates/${req.file.filename}`,
    };

    const record = new AdjunctFaculty(recordData);
    await record.save();
    res.status(201).json(record);
  } catch (error) {
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    res.status(500).json({ error: error.message });
  }
});

router.put('/adjunct/:id', getFacultyId, upload.single('certificate'), async (req, res) => {
  try {
    const oldRecord = await AdjunctFaculty.findOne({ _id: req.params.id, facultyId: req.facultyId });
    if (!oldRecord) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(404).json({ error: 'Record not found' });
    }

    const updateData = { ...req.body, updatedAt: Date.now() };

    if (req.file) {
      updateData.certificate = `/uploads/certificates/${req.file.filename}`;
      if (oldRecord.certificate) {
        const oldPath = path.join(__dirname, '..', oldRecord.certificate);
        if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      }
    } else if (!oldRecord.certificate) {
      return res.status(400).json({ error: 'Certificate is mandatory. Please upload a PDF, JPG, PNG, or DOCX file.' });
    }

    const { fromDate, toDate } = req.body;
    if (fromDate && toDate) {
      const from = new Date(fromDate);
      const to = new Date(toDate);
      if (to < from) {
        if (req.file) fs.unlinkSync(req.file.path);
        return res.status(400).json({ error: 'To date must be on or after From date.' });
      }
      updateData.fromDate = from;
      updateData.toDate = to;
    }

    const record = await AdjunctFaculty.findOneAndUpdate(
      { _id: req.params.id, facultyId: req.facultyId },
      updateData,
      { new: true }
    );
    res.json(record);
  } catch (error) {
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    res.status(500).json({ error: error.message });
  }
});

router.delete('/adjunct/:id', getFacultyId, async (req, res) => {
  try {
    const record = await AdjunctFaculty.findOneAndDelete({
      _id: req.params.id,
      facultyId: req.facultyId,
    });
    if (!record) {
      return res.status(404).json({ error: 'Record not found' });
    }
    res.json({ message: 'Record deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ========== Notifications Routes ==========
router.get('/notifications', getFacultyId, async (req, res) => {
  try {
    const records = await Notification.find({ recipientId: req.facultyId })
      .sort({ timestamp: -1 })
      .limit(50);
    res.json(records);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/notifications/:id/read', getFacultyId, async (req, res) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, recipientId: req.facultyId },
      { read: true },
      { new: true }
    );
    if (!notification) {
      return res.status(404).json({ error: 'Notification not found' });
    }
    res.json(notification);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/notifications/read-all', getFacultyId, async (req, res) => {
  try {
    await Notification.updateMany(
      { recipientId: req.facultyId, read: false },
      { read: true }
    );
    res.json({ message: 'All notifications marked as read' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/notifications/:id', getFacultyId, async (req, res) => {
  try {
    const notification = await Notification.findOneAndDelete({
      _id: req.params.id,
      recipientId: req.facultyId
    });

    if (!notification) {
      return res.status(404).json({ error: 'Notification not found' });
    }

    res.json({ message: 'Notification deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ========== Dashboard Stats ==========
router.get('/dashboard', getFacultyId, async (req, res) => {
  try {
    const [
      fdpAttended, fdpOrganized, seminars, abl, jointTeaching, adjunct,
      reimbursements, achievements, internships, upcomingEvents
    ] = await Promise.all([
      FDPAttended.countDocuments({ facultyId: req.facultyId }),
      FDPOrganized.countDocuments({ facultyId: req.facultyId }),
      Seminar.countDocuments({ facultyId: req.facultyId }),
      ABL.countDocuments({ facultyId: req.facultyId }),
      JointTeaching.countDocuments({ facultyId: req.facultyId }),
      AdjunctFaculty.countDocuments({ facultyId: req.facultyId }),
      FDPReimbursement.countDocuments({ facultyId: req.facultyId }),
      Achievement.countDocuments({ facultyId: req.facultyId }),
      Internship.countDocuments({ facultyId: req.facultyId }),
      UpcomingEvent.countDocuments({ facultyId: req.facultyId }),
    ]);

    res.json({
      stats: {
        fdpAttended,
        fdpOrganized,
        seminars,
        abl,
        jointTeaching,
        adjunct,
        reimbursements,
        achievements,
        internships,
        upcomingEvents
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ========== FDP Reimbursement Routes ==========
router.get('/reimbursements', getFacultyId, async (req, res) => {
  try {
    const records = await FDPReimbursement.find({ facultyId: req.facultyId })
      .populate('fdpId', 'title')
      .sort({ createdAt: -1 });
    res.json(records);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/reimbursements', getFacultyId, upload.single('receiptDocument'), checkAutoApprove, async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Receipt document is mandatory. Please upload a PDF, JPG, or PNG file.' });
    }

    const { amount, expenseType, otherExpenseType, accountNumber } = req.body;

    // Validate amount - must be positive whole number
    const amountNum = parseFloat(amount);
    if (isNaN(amountNum) || amountNum <= 0 || !Number.isInteger(amountNum)) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(400).json({ error: 'Amount must be a positive whole number.' });
    }

    // Validate account number - must be numeric only and at least 10 digits
    if (accountNumber && (!/^\d+$/.test(accountNumber) || accountNumber.length < 10)) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(400).json({ error: 'Account number must contain only numbers and be at least 10 digits long.' });
    }

    // Validate other expense type if selected
    if (expenseType === 'other' && (!otherExpenseType || !otherExpenseType.trim())) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(400).json({ error: 'Other expense type is required when "Other" is selected.' });
    }

    const recordData = {
      fdpId: req.body.fdpId,
      fdpTitle: req.body.fdpTitle,
      facultyId: req.facultyId,
      amount: amountNum,
      currency: req.body.currency || 'INR',
      expenseType: expenseType,
      description: req.body.description,
      receiptDocument: `/uploads/certificates/${req.file.filename}`,
      bankDetails: {
        accountNumber: req.body.accountNumber,
        ifscCode: req.body.ifscCode,
        bankName: req.body.bankName,
        accountHolderName: req.body.accountHolderName,
        bankBranch: req.body.bankBranch,
      },
    };

    const record = new FDPReimbursement(recordData);
    await record.save();
    res.status(201).json(record);
  } catch (error) {
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    res.status(500).json({ error: error.message });
  }
});

router.put('/reimbursements/:id', getFacultyId, upload.single('receiptDocument'), async (req, res) => {
  try {
    const oldRecord = await FDPReimbursement.findOne({ _id: req.params.id, facultyId: req.facultyId });
    if (!oldRecord) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(404).json({ error: 'Record not found' });
    }

    const updateData = {
      updatedAt: Date.now()
    };

    if (req.body.fdpId) updateData.fdpId = req.body.fdpId;
    if (req.body.fdpTitle) updateData.fdpTitle = req.body.fdpTitle;
    if (req.body.currency) updateData.currency = req.body.currency;
    if (req.body.expenseType) updateData.expenseType = req.body.expenseType;
    if (req.body.description !== undefined) updateData.description = req.body.description;

    // Validate amount if provided
    const amount = req.body.amount;
    const accountNumber = req.body.accountNumber;

    if (amount !== undefined) {
      const amountNum = parseFloat(amount);
      if (isNaN(amountNum) || amountNum <= 0 || !Number.isInteger(amountNum)) {
        if (req.file) fs.unlinkSync(req.file.path);
        return res.status(400).json({ error: 'Amount must be a positive whole number.' });
      }
      updateData.amount = amountNum;
    }

    // Validate account number if provided
    if (accountNumber !== undefined && (!/^\d+$/.test(accountNumber) || accountNumber.length < 10)) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(400).json({ error: 'Account number must contain only numbers and be at least 10 digits long.' });
    }

    // Build bankDetails nested object from flat fields
    if (accountNumber || req.body.ifscCode || req.body.bankName || req.body.accountHolderName || req.body.bankBranch) {
      updateData.bankDetails = {
        accountNumber: accountNumber || oldRecord.bankDetails?.accountNumber,
        ifscCode: req.body.ifscCode || oldRecord.bankDetails?.ifscCode,
        bankName: req.body.bankName || oldRecord.bankDetails?.bankName,
        accountHolderName: req.body.accountHolderName || oldRecord.bankDetails?.accountHolderName,
        bankBranch: req.body.bankBranch || oldRecord.bankDetails?.bankBranch,
      };
    }

    // Handle receipt document upload
    if (req.file) {
      updateData.receiptDocument = `/uploads/certificates/${req.file.filename}`;
      // Delete old receipt if exists
      if (oldRecord.receiptDocument) {
        const oldPath = path.join(__dirname, '..', oldRecord.receiptDocument);
        if (fs.existsSync(oldPath)) {
          fs.unlinkSync(oldPath);
        }
      }
    } else if (!oldRecord.receiptDocument) {
      return res.status(400).json({ error: 'Receipt document is mandatory. Please upload a PDF, JPG, or PNG file.' });
    }

    const record = await FDPReimbursement.findOneAndUpdate(
      { _id: req.params.id, facultyId: req.facultyId },
      updateData,
      { new: true }
    );

    if (!record) {
      if (req.file) {
        fs.unlinkSync(req.file.path);
      }
      return res.status(404).json({ error: 'Record not found' });
    }
    res.json(record);
  } catch (error) {
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    res.status(500).json({ error: error.message });
  }
});

router.delete('/reimbursements/:id', getFacultyId, async (req, res) => {
  try {
    const record = await FDPReimbursement.findOneAndDelete({
      _id: req.params.id,
      facultyId: req.facultyId,
    });
    if (!record) {
      return res.status(404).json({ error: 'Record not found' });
    }

    // Delete receipt document if exists
    if (record.receiptDocument) {
      const filePath = path.join(__dirname, '..', record.receiptDocument);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }

    res.json({ message: 'Record deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ========== Achievement Routes ==========
router.get('/achievements', getFacultyId, async (req, res) => {
  try {
    const records = await Achievement.find({ facultyId: req.facultyId })
      .sort({ date: -1, createdAt: -1 });
    res.json(records);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/achievements', getFacultyId, upload.fields([
  { name: 'certificate', maxCount: 1 },
  { name: 'supportingDocument', maxCount: 1 }
]), checkAutoApprove, async (req, res) => {
  try {
    const { category, patentType } = req.body;

    // Validate certificate is mandatory
    if (!req.files?.certificate) {
      return res.status(400).json({ error: 'Certificate is mandatory. Please upload a PDF, JPG, or PNG file.' });
    }

    // Validate patent type if patent is selected
    if (category === 'patent' && (!patentType || !patentType.trim())) {
      if (req.files) {
        Object.values(req.files).flat().forEach(file => {
          if (fs.existsSync(file.path)) {
            fs.unlinkSync(file.path);
          }
        });
      }
      return res.status(400).json({ error: 'Patent type is required when patent category is selected.' });
    }

    const recordData = {
      ...req.body,
      facultyId: req.facultyId,
      certificate: `/uploads/certificates/${req.files.certificate[0].filename}`,
    };

    if (req.files?.supportingDocument) {
      recordData.supportingDocument = `/uploads/certificates/${req.files.supportingDocument[0].filename}`;
    }

    const record = new Achievement(recordData);
    await record.save();
    res.status(201).json(record);
  } catch (error) {
    // Clean up uploaded files on error
    if (req.files) {
      Object.values(req.files).flat().forEach(file => {
        if (fs.existsSync(file.path)) {
          fs.unlinkSync(file.path);
        }
      });
    }
    res.status(500).json({ error: error.message });
  }
});

router.put('/achievements/:id', getFacultyId, upload.fields([
  { name: 'certificate', maxCount: 1 },
  { name: 'supportingDocument', maxCount: 1 }
]), async (req, res) => {
  try {
    const { category, patentType } = req.body;
    const updateData = {
      ...req.body,
      updatedAt: Date.now()
    };

    const oldRecord = await Achievement.findById(req.params.id);
    if (!oldRecord) {
      if (req.files) {
        Object.values(req.files).flat().forEach(file => {
          if (fs.existsSync(file.path)) {
            fs.unlinkSync(file.path);
          }
        });
      }
      return res.status(404).json({ error: 'Record not found' });
    }

    // Validate patent type if patent is selected
    if (category === 'patent' && (!patentType || !patentType.trim())) {
      if (req.files) {
        Object.values(req.files).flat().forEach(file => {
          if (fs.existsSync(file.path)) {
            fs.unlinkSync(file.path);
          }
        });
      }
      return res.status(400).json({ error: 'Patent type is required when patent category is selected.' });
    }

    if (req.files?.certificate) {
      updateData.certificate = `/uploads/certificates/${req.files.certificate[0].filename}`;
      if (oldRecord && oldRecord.certificate) {
        const oldPath = path.join(__dirname, '..', oldRecord.certificate);
        if (fs.existsSync(oldPath)) {
          fs.unlinkSync(oldPath);
        }
      }
    }

    if (req.files?.supportingDocument) {
      updateData.supportingDocument = `/uploads/certificates/${req.files.supportingDocument[0].filename}`;
      if (oldRecord && oldRecord.supportingDocument) {
        const oldPath = path.join(__dirname, '..', oldRecord.supportingDocument);
        if (fs.existsSync(oldPath)) {
          fs.unlinkSync(oldPath);
        }
      }
    }

    const record = await Achievement.findOneAndUpdate(
      { _id: req.params.id, facultyId: req.facultyId },
      updateData,
      { new: true }
    );

    if (!record) {
      if (req.files) {
        Object.values(req.files).flat().forEach(file => {
          if (fs.existsSync(file.path)) {
            fs.unlinkSync(file.path);
          }
        });
      }
      return res.status(404).json({ error: 'Record not found' });
    }
    res.json(record);
  } catch (error) {
    if (req.files) {
      Object.values(req.files).flat().forEach(file => {
        if (fs.existsSync(file.path)) {
          fs.unlinkSync(file.path);
        }
      });
    }
    res.status(500).json({ error: error.message });
  }
});

router.delete('/achievements/:id', getFacultyId, async (req, res) => {
  try {
    const record = await Achievement.findOneAndDelete({
      _id: req.params.id,
      facultyId: req.facultyId,
    });
    if (!record) {
      return res.status(404).json({ error: 'Record not found' });
    }

    // Delete documents if exist
    if (record.certificate) {
      const filePath = path.join(__dirname, '..', record.certificate);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }
    if (record.supportingDocument) {
      const filePath = path.join(__dirname, '..', record.supportingDocument);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }

    res.json({ message: 'Record deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ========== Internship Routes ==========
router.get('/internships', getFacultyId, async (req, res) => {
  try {
    const records = await Internship.find({ facultyId: req.facultyId })
      .sort({ startDate: -1, createdAt: -1 });
    res.json(records);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/internships', getFacultyId, upload.fields([
  { name: 'certificate', maxCount: 1 },
  { name: 'report', maxCount: 1 }
]), checkAutoApprove, async (req, res) => {
  try {
    // Validate mandatory fields
    if (!req.files?.certificate) {
      return res.status(400).json({ error: 'Certificate is mandatory. Please upload a certificate file.' });
    }

    const recordData = {
      ...req.body,
      facultyId: req.facultyId,
    };

    if (req.body.startDate) recordData.startDate = new Date(req.body.startDate);
    if (req.body.endDate) recordData.endDate = new Date(req.body.endDate);
    if (req.body.duration) recordData.duration = parseInt(req.body.duration);
    if (req.body.durationUnit) recordData.durationUnit = req.body.durationUnit;
    if (req.body.stipend) recordData.stipend = parseFloat(req.body.stipend);
    if (req.body.feedbackRating) recordData.feedbackRating = parseInt(req.body.feedbackRating);
    if (req.body.skillsGained) {
      recordData.skillsGained = typeof req.body.skillsGained === 'string'
        ? req.body.skillsGained.split(',').map(s => s.trim())
        : req.body.skillsGained;
    }

    if (req.files?.certificate) {
      recordData.certificate = `/uploads/certificates/${req.files.certificate[0].filename}`;
    }

    if (req.files?.report) {
      recordData.report = `/uploads/certificates/${req.files.report[0].filename}`;
    }

    const record = new Internship(recordData);
    await record.save();

    // Notify all admins
    try {
      const admins = await User.find({ role: 'admin' });
      const faculty = await User.findById(req.facultyId);
      for (const admin of admins) {
        await Notification.create({
          recipientId: admin._id,
          sender: 'Faculty System',
          message: `New Internship record added by ${faculty ? faculty.name : 'a faculty member'} and needs your approval.`,
          type: 'info'
        });
      }
    } catch (notifError) {
      console.error('Error creating admin notifications for Internship:', notifError);
    }

    res.status(201).json(record);
  } catch (error) {
    if (req.files) {
      Object.values(req.files).flat().forEach(file => {
        if (fs.existsSync(file.path)) {
          fs.unlinkSync(file.path);
        }
      });
    }
    res.status(500).json({ error: error.message });
  }
});

router.put('/internships/:id', getFacultyId, upload.fields([
  { name: 'certificate', maxCount: 1 },
  { name: 'report', maxCount: 1 }
]), async (req, res) => {
  try {
    const updateData = {
      ...req.body,
      updatedAt: Date.now()
    };

    if (req.body.startDate) updateData.startDate = new Date(req.body.startDate);
    if (req.body.endDate) updateData.endDate = new Date(req.body.endDate);
    if (req.body.duration) updateData.duration = parseInt(req.body.duration);
    if (req.body.durationUnit) updateData.durationUnit = req.body.durationUnit;
    if (req.body.stipend) updateData.stipend = parseFloat(req.body.stipend);
    if (req.body.feedbackRating) updateData.feedbackRating = parseInt(req.body.feedbackRating);
    if (req.body.skillsGained) {
      updateData.skillsGained = typeof req.body.skillsGained === 'string'
        ? req.body.skillsGained.split(',').map(s => s.trim())
        : req.body.skillsGained;
    }

    const oldRecord = await Internship.findById(req.params.id);
    if (!oldRecord) {
      if (req.files) {
        Object.values(req.files).flat().forEach(file => {
          if (fs.existsSync(file.path)) {
            fs.unlinkSync(file.path);
          }
        });
      }
      return res.status(404).json({ error: 'Record not found' });
    }

    if (req.files?.certificate) {
      updateData.certificate = `/uploads/certificates/${req.files.certificate[0].filename}`;
      if (oldRecord && oldRecord.certificate) {
        const oldPath = path.join(__dirname, '..', oldRecord.certificate);
        if (fs.existsSync(oldPath)) {
          fs.unlinkSync(oldPath);
        }
      }
    }

    if (req.files?.report) {
      updateData.report = `/uploads/certificates/${req.files.report[0].filename}`;
      if (oldRecord && oldRecord.report) {
        const oldPath = path.join(__dirname, '..', oldRecord.report);
        if (fs.existsSync(oldPath)) {
          fs.unlinkSync(oldPath);
        }
      }
    }

    const record = await Internship.findOneAndUpdate(
      { _id: req.params.id, facultyId: req.facultyId },
      updateData,
      { new: true }
    );

    if (!record) {
      if (req.files) {
        Object.values(req.files).flat().forEach(file => {
          if (fs.existsSync(file.path)) {
            fs.unlinkSync(file.path);
          }
        });
      }
      return res.status(404).json({ error: 'Record not found' });
    }
    res.json(record);
  } catch (error) {
    if (req.files) {
      Object.values(req.files).flat().forEach(file => {
        if (fs.existsSync(file.path)) {
          fs.unlinkSync(file.path);
        }
      });
    }
    res.status(500).json({ error: error.message });
  }
});

router.delete('/internships/:id', getFacultyId, async (req, res) => {
  try {
    const record = await Internship.findOneAndDelete({
      _id: req.params.id,
      facultyId: req.facultyId,
    });
    if (!record) {
      return res.status(404).json({ error: 'Record not found' });
    }

    // Delete documents if exist
    if (record.certificate) {
      const filePath = path.join(__dirname, '..', record.certificate);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }
    if (record.report) {
      const filePath = path.join(__dirname, '..', record.report);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }

    res.json({ message: 'Record deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ========== Upcoming Events Routes ==========
router.get('/upcoming-events', getFacultyId, async (req, res) => {
  try {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    // Auto-delete events whose start date is before today
    await UpcomingEvent.deleteMany({
      facultyId: req.facultyId,
      startDate: { $lt: startOfToday }
    });

    const records = await UpcomingEvent.find({ facultyId: req.facultyId })
      .sort({ startDate: 1, createdAt: -1 });
    res.json(records);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/upcoming-events', getFacultyId, checkAutoApprove, async (req, res) => {
  try {
    const eventData = {
      ...req.body,
      facultyId: req.facultyId,
    };

    if (req.body.startDate) eventData.startDate = new Date(req.body.startDate);
    if (req.body.endDate) eventData.endDate = new Date(req.body.endDate);
    if (req.body.duration) eventData.duration = parseInt(req.body.duration);

    const record = new UpcomingEvent(eventData);
    await record.save();
    res.status(201).json(record);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/upcoming-events/:id', getFacultyId, async (req, res) => {
  try {
    const updateData = {
      ...req.body,
      updatedAt: Date.now()
    };

    if (req.body.startDate) updateData.startDate = new Date(req.body.startDate);
    if (req.body.endDate) updateData.endDate = new Date(req.body.endDate);
    if (req.body.duration) updateData.duration = parseInt(req.body.duration);

    const record = await UpcomingEvent.findOneAndUpdate(
      { _id: req.params.id, facultyId: req.facultyId },
      updateData,
      { new: true }
    );

    if (!record) {
      return res.status(404).json({ error: 'Record not found' });
    }

    res.json(record);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/upcoming-events/:id/notification', getFacultyId, async (req, res) => {
  try {
    const record = await UpcomingEvent.findOneAndUpdate(
      { _id: req.params.id, facultyId: req.facultyId },
      { notificationSent: true },
      { new: true }
    );

    if (!record) {
      return res.status(404).json({ error: 'Record not found' });
    }

    res.json(record);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/upcoming-events/:id', getFacultyId, async (req, res) => {
  try {
    const record = await UpcomingEvent.findOneAndDelete({
      _id: req.params.id,
      facultyId: req.facultyId,
    });

    if (!record) {
      return res.status(404).json({ error: 'Record not found' });
    }

    res.json({ message: 'Event deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


// ========== Industry Collaboration Routes ==========

// Helper: validate award period (Jun 2025 – May 2026)
const isInAwardPeriod = (dateStr) => {
  const d = new Date(dateStr);
  const start = new Date('2025-06-01');
  const end = new Date('2026-05-31T23:59:59');
  return d >= start && d <= end;
};

router.get('/industry-collaboration', getFacultyId, async (req, res) => {
  try {
    const records = await IndustryCollaboration.find({ facultyId: req.facultyId })
      .sort({ date: -1, createdAt: -1 });
    res.json(records);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/industry-collaboration', getFacultyId, upload.fields([
  { name: 'proofDocument', maxCount: 1 },
  { name: 'writeupDocument', maxCount: 1 },
]), async (req, res) => {
  try {
    const { category, date, departmentGroup, details, points, subType, amount, duration, industryName, categoryMetadata } = req.body;

    // Mandatory proof
    if (!req.files?.proofDocument) {
      return res.status(400).json({ error: 'Proof document is mandatory.' });
    }

    // For industrial visits & student-project-guidance, writeup is mandatory
    if (['industrial-visits', 'student-project-guidance'].includes(category) && !req.files?.writeupDocument) {
      if (req.files) Object.values(req.files).flat().forEach(f => { if (fs.existsSync(f.path)) fs.unlinkSync(f.path); });
      return res.status(400).json({ error: 'One-page write-up document is mandatory for this category.' });
    }

    // Date must be in Jun 2025 – May 2026
    if (!date || !isInAwardPeriod(date)) {
      if (req.files) Object.values(req.files).flat().forEach(f => { if (fs.existsSync(f.path)) fs.unlinkSync(f.path); });
      return res.status(400).json({ error: 'Date must be within the award period: June 2025 – May 2026.' });
    }

    const recordData = {
      facultyId: req.facultyId,
      category,
      subType: subType || '',
      departmentGroup,
      points: parseFloat(points) || 0,
      details,
      date: new Date(date),
      awardPeriod: '2025-2026',
      proofDocument: `/uploads/certificates/${req.files.proofDocument[0].filename}`,
    };

    if (amount) recordData.amount = parseFloat(amount);
    if (duration) recordData.duration = duration;
    if (industryName) recordData.industryName = industryName;
    if (categoryMetadata) {
      try { recordData.categoryMetadata = JSON.parse(categoryMetadata); } catch { recordData.categoryMetadata = {}; }
    }
    if (req.files?.writeupDocument) {
      recordData.writeupDocument = `/uploads/certificates/${req.files.writeupDocument[0].filename}`;
    }

    const record = new IndustryCollaboration(recordData);
    await record.save();
    res.status(201).json(record);
  } catch (error) {
    if (req.files) Object.values(req.files).flat().forEach(f => { if (fs.existsSync(f.path)) fs.unlinkSync(f.path); });
    res.status(500).json({ error: error.message });
  }
});

router.put('/industry-collaboration/:id', getFacultyId, upload.fields([
  { name: 'proofDocument', maxCount: 1 },
  { name: 'writeupDocument', maxCount: 1 },
]), async (req, res) => {
  try {
    const oldRecord = await IndustryCollaboration.findOne({ _id: req.params.id, facultyId: req.facultyId });
    if (!oldRecord) {
      if (req.files) Object.values(req.files).flat().forEach(f => { if (fs.existsSync(f.path)) fs.unlinkSync(f.path); });
      return res.status(404).json({ error: 'Record not found' });
    }

    if (oldRecord.status !== 'pending') {
      if (req.files) Object.values(req.files).flat().forEach(f => { if (fs.existsSync(f.path)) fs.unlinkSync(f.path); });
      return res.status(400).json({ error: 'Only pending records can be edited.' });
    }

    const { date } = req.body;
    if (date && !isInAwardPeriod(date)) {
      if (req.files) Object.values(req.files).flat().forEach(f => { if (fs.existsSync(f.path)) fs.unlinkSync(f.path); });
      return res.status(400).json({ error: 'Date must be within the award period: June 2025 – May 2026.' });
    }

    const updateData = { ...req.body, updatedAt: Date.now() };
    if (date) updateData.date = new Date(date);
    if (req.body.points) updateData.points = parseFloat(req.body.points);
    if (req.body.amount) updateData.amount = parseFloat(req.body.amount);
    if (req.body.categoryMetadata) {
      try { updateData.categoryMetadata = JSON.parse(req.body.categoryMetadata); } catch { delete updateData.categoryMetadata; }
    }

    if (req.files?.proofDocument) {
      updateData.proofDocument = `/uploads/certificates/${req.files.proofDocument[0].filename}`;
      if (oldRecord.proofDocument) {
        const p = path.join(__dirname, '..', oldRecord.proofDocument);
        if (fs.existsSync(p)) fs.unlinkSync(p);
      }
    }
    if (req.files?.writeupDocument) {
      updateData.writeupDocument = `/uploads/certificates/${req.files.writeupDocument[0].filename}`;
      if (oldRecord.writeupDocument) {
        const p = path.join(__dirname, '..', oldRecord.writeupDocument);
        if (fs.existsSync(p)) fs.unlinkSync(p);
      }
    }

    const record = await IndustryCollaboration.findOneAndUpdate(
      { _id: req.params.id, facultyId: req.facultyId },
      updateData,
      { new: true }
    );
    res.json(record);
  } catch (error) {
    if (req.files) Object.values(req.files).flat().forEach(f => { if (fs.existsSync(f.path)) fs.unlinkSync(f.path); });
    res.status(500).json({ error: error.message });
  }
});

router.delete('/industry-collaboration/:id', getFacultyId, async (req, res) => {
  try {
    const record = await IndustryCollaboration.findOneAndDelete({ _id: req.params.id, facultyId: req.facultyId });
    if (!record) return res.status(404).json({ error: 'Record not found' });
    ['proofDocument', 'writeupDocument'].forEach(field => {
      if (record[field]) {
        const p = path.join(__dirname, '..', record[field]);
        if (fs.existsSync(p)) fs.unlinkSync(p);
      }
    });
    res.json({ message: 'Record deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ========== Industry Collaboration Routes ==========
router.get('/industry-collaboration', getFacultyId, async (req, res) => {
  try {
    const records = await IndustryCollaboration.find({ facultyId: req.facultyId }).sort({ date: -1, createdAt: -1 });
    res.json(records);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

const icUpload = multer({
  storage: storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: fileFilter,
}).fields([
  { name: 'proofDocument', maxCount: 1 },
  { name: 'writeupDocument', maxCount: 1 },
]);

router.post('/industry-collaboration', getFacultyId, icUpload, async (req, res) => {
  try {
    const files = req.files || {};
    if (!files.proofDocument) {
      return res.status(400).json({ error: 'Proof document is mandatory. Please upload a file.' });
    }
    const { category, departmentGroup, date } = req.body;
    if (!category || !departmentGroup || !date) {
      if (files.proofDocument) fs.unlinkSync(files.proofDocument[0].path);
      if (files.writeupDocument) fs.unlinkSync(files.writeupDocument[0].path);
      return res.status(400).json({ error: 'Category, department group, and date are required.' });
    }
    // Validate date period
    const d = new Date(date);
    const start = new Date('2025-06-01');
    const end = new Date('2026-05-31T23:59:59');
    if (d < start || d > end) {
      if (files.proofDocument) fs.unlinkSync(files.proofDocument[0].path);
      if (files.writeupDocument) fs.unlinkSync(files.writeupDocument[0].path);
      return res.status(400).json({ error: 'Date must be within June 2025 – May 2026.' });
    }
    let categoryMetadata = {};
    try { categoryMetadata = JSON.parse(req.body.categoryMetadata || '{}'); } catch (e) { }
    const recordData = {
      ...req.body,
      facultyId: req.facultyId,
      date: d,
      categoryMetadata,
      proofDocument: `/uploads/certificates/${files.proofDocument[0].filename}`,
    };
    if (files.writeupDocument) {
      recordData.writeupDocument = `/uploads/certificates/${files.writeupDocument[0].filename}`;
    }
    const record = new IndustryCollaboration(recordData);
    await record.save();
    res.status(201).json(record);
  } catch (error) {
    const files = req.files || {};
    if (files.proofDocument) { try { fs.unlinkSync(files.proofDocument[0].path); } catch (e) { } }
    if (files.writeupDocument) { try { fs.unlinkSync(files.writeupDocument[0].path); } catch (e) { } }
    res.status(500).json({ error: error.message });
  }
});

router.put('/industry-collaboration/:id', getFacultyId, icUpload, async (req, res) => {
  try {
    const oldRecord = await IndustryCollaboration.findOne({ _id: req.params.id, facultyId: req.facultyId });
    if (!oldRecord) {
      const files = req.files || {};
      if (files.proofDocument) fs.unlinkSync(files.proofDocument[0].path);
      if (files.writeupDocument) fs.unlinkSync(files.writeupDocument[0].path);
      return res.status(404).json({ error: 'Record not found' });
    }
    const files = req.files || {};
    let categoryMetadata = oldRecord.categoryMetadata || {};
    try { categoryMetadata = JSON.parse(req.body.categoryMetadata || '{}'); } catch (e) { }
    const updateData = { ...req.body, categoryMetadata, updatedAt: Date.now() };
    if (files.proofDocument) {
      updateData.proofDocument = `/uploads/certificates/${files.proofDocument[0].filename}`;
      if (oldRecord.proofDocument) {
        const oldPath = path.join(__dirname, '..', oldRecord.proofDocument);
        if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      }
    } else if (!oldRecord.proofDocument) {
      return res.status(400).json({ error: 'Proof document is mandatory.' });
    }
    if (files.writeupDocument) {
      updateData.writeupDocument = `/uploads/certificates/${files.writeupDocument[0].filename}`;
      if (oldRecord.writeupDocument) {
        const oldPath = path.join(__dirname, '..', oldRecord.writeupDocument);
        if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      }
    }
    const record = await IndustryCollaboration.findOneAndUpdate(
      { _id: req.params.id, facultyId: req.facultyId },
      updateData,
      { new: true }
    );
    res.json(record);
  } catch (error) {
    const files = req.files || {};
    if (files.proofDocument) { try { fs.unlinkSync(files.proofDocument[0].path); } catch (e) { } }
    if (files.writeupDocument) { try { fs.unlinkSync(files.writeupDocument[0].path); } catch (e) { } }
    res.status(500).json({ error: error.message });
  }
});

router.delete('/industry-collaboration/:id', getFacultyId, async (req, res) => {
  try {
    const record = await IndustryCollaboration.findOneAndDelete({ _id: req.params.id, facultyId: req.facultyId });
    if (!record) return res.status(404).json({ error: 'Record not found' });
    if (record.proofDocument) {
      const p = path.join(__dirname, '..', record.proofDocument);
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
    if (record.writeupDocument) {
      const p = path.join(__dirname, '..', record.writeupDocument);
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
    res.json({ message: 'Record deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;


