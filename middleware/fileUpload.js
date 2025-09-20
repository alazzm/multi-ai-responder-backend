// File Upload Middleware
// Location: backend/middleware/fileUpload.js

const multer = require('multer');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

// Configure multer for file uploads
const storage = multer.memoryStorage(); // Store in memory for processing

const fileFilter = (req, file, cb) => {
    // Allowed file types
    const allowedTypes = [
        'image/jpeg',
        'image/png',
        'image/gif',
        'image/bmp',
        'image/webp',
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'text/plain',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    ];

    if (allowedTypes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error(`File type ${file.mimetype} is not supported`), false);
    }
};

// Create multer upload instance
const upload = multer({
    storage: storage,
    fileFilter: fileFilter,
    limits: {
        fileSize: 50 * 1024 * 1024, // 50MB limit
        files: 10 // Maximum 10 files at once
    }
});

// Middleware for single file upload
const uploadSingle = (fieldName = 'file') => {
    return (req, res, next) => {
        upload.single(fieldName)(req, res, (err) => {
            if (err) {
                if (err instanceof multer.MulterError) {
                    switch (err.code) {
                        case 'LIMIT_FILE_SIZE':
                            return res.status(413).json({
                                success: false,
                                error: 'File too large. Maximum size is 50MB.'
                            });
                        case 'LIMIT_FILE_COUNT':
                            return res.status(413).json({
                                success: false,
                                error: 'Too many files. Maximum is 10 files.'
                            });
                        case 'LIMIT_UNEXPECTED_FILE':
                            return res.status(400).json({
                                success: false,
                                error: 'Unexpected file field.'
                            });
                        default:
                            return res.status(400).json({
                                success: false,
                                error: `Upload error: ${err.message}`
                            });
                    }
                } else {
                    return res.status(400).json({
                        success: false,
                        error: err.message
                    });
                }
            }
            next();
        });
    };
};

// Middleware for multiple file upload
const uploadMultiple = (fieldName = 'files', maxCount = 10) => {
    return (req, res, next) => {
        upload.array(fieldName, maxCount)(req, res, (err) => {
            if (err) {
                if (err instanceof multer.MulterError) {
                    switch (err.code) {
                        case 'LIMIT_FILE_SIZE':
                            return res.status(413).json({
                                success: false,
                                error: 'One or more files are too large. Maximum size is 50MB per file.'
                            });
                        case 'LIMIT_FILE_COUNT':
                            return res.status(413).json({
                                success: false,
                                error: `Too many files. Maximum is ${maxCount} files.`
                            });
                        default:
                            return res.status(400).json({
                                success: false,
                                error: `Upload error: ${err.message}`
                            });
                    }
                } else {
                    return res.status(400).json({
                        success: false,
                        error: err.message
                    });
                }
            }
            next();
        });
    };
};

// File validation middleware
const validateFileUpload = (req, res, next) => {
    if (!req.file && !req.files) {
        return res.status(400).json({
            success: false,
            error: 'No file uploaded'
        });
    }

    // Additional validation can be added here
    // such as checking file signatures, virus scanning, etc.

    next();
};

// Rate limiting for file uploads
const { rateLimit } = require('express-rate-limit');

const fileUploadLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 20, // limit each IP to 20 file uploads per windowMs
    message: {
        success: false,
        error: 'Too many file uploads, please try again later.'
    },
    standardHeaders: true,
    legacyHeaders: false,
});

module.exports = {
    uploadSingle,
    uploadMultiple,
    validateFileUpload,
    fileUploadLimiter
};