// File Routes
// Location: backend/routes/files.js

const express = require('express');
const router = express.Router();
const FileProcessingService = require('../services/fileProcessingService');
const { uploadSingle, uploadMultiple, validateFileUpload, fileUploadLimiter } = require('../middleware/fileUpload');
const { authenticateToken } = require('../middleware/security');
const fs = require('fs').promises;
const path = require('path');

const fileService = new FileProcessingService();

// In-memory storage for file metadata (replace with database in production)
const fileMetadata = new Map();

// Apply rate limiting to all file routes
router.use(fileUploadLimiter);

// Upload single file
router.post('/upload', authenticateToken, uploadSingle('file'), validateFileUpload, async (req, res) => {
    try {
        const { file } = req;
        const userId = req.user.id || 'anonymous';

        console.log('Processing file upload:', {
            originalName: file.originalname,
            size: file.size,
            mimeType: file.mimetype
        });

        // Process the file
        const result = await fileService.processFile(
            file.buffer,
            file.originalname,
            file.mimetype
        );

        // Store metadata
        const metadata = {
            id: result.fileId,
            userId,
            originalName: result.originalName,
            fileName: result.fileName,
            filePath: result.filePath,
            thumbnailPath: result.thumbnailPath,
            fileSize: result.fileSize,
            mimeType: result.mimeType,
            extractedText: result.extractedText,
            pageCount: result.pageCount,
            processingType: result.processingType,
            metadata: result.metadata,
            uploadedAt: new Date().toISOString(),
            status: 'completed'
        };

        fileMetadata.set(result.fileId, metadata);

        // Return success response
        res.json({
            success: true,
            file: {
                id: result.fileId,
                originalName: result.originalName,
                fileSize: result.fileSize,
                mimeType: result.mimeType,
                pageCount: result.pageCount,
                processingType: result.processingType,
                hasText: result.extractedText && result.extractedText.length > 0,
                textLength: result.extractedText ? result.extractedText.length : 0,
                uploadedAt: metadata.uploadedAt
            }
        });

    } catch (error) {
        console.error('File upload error:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Upload multiple files
router.post('/upload-multiple', authenticateToken, uploadMultiple('files', 5), validateFileUpload, async (req, res) => {
    try {
        const { files } = req;
        const userId = req.user.id || 'anonymous';
        const results = [];

        for (const file of files) {
            try {
                const result = await fileService.processFile(
                    file.buffer,
                    file.originalname,
                    file.mimetype
                );

                const metadata = {
                    id: result.fileId,
                    userId,
                    originalName: result.originalName,
                    fileName: result.fileName,
                    filePath: result.filePath,
                    thumbnailPath: result.thumbnailPath,
                    fileSize: result.fileSize,
                    mimeType: result.mimeType,
                    extractedText: result.extractedText,
                    pageCount: result.pageCount,
                    processingType: result.processingType,
                    metadata: result.metadata,
                    uploadedAt: new Date().toISOString(),
                    status: 'completed'
                };

                fileMetadata.set(result.fileId, metadata);

                results.push({
                    id: result.fileId,
                    originalName: result.originalName,
                    fileSize: result.fileSize,
                    mimeType: result.mimeType,
                    pageCount: result.pageCount,
                    processingType: result.processingType,
                    hasText: result.extractedText && result.extractedText.length > 0,
                    uploadedAt: metadata.uploadedAt,
                    status: 'success'
                });

            } catch (error) {
                console.error(`Error processing file ${file.originalname}:`, error);
                results.push({
                    originalName: file.originalname,
                    status: 'error',
                    error: error.message
                });
            }
        }

        res.json({
            success: true,
            files: results
        });

    } catch (error) {
        console.error('Multiple file upload error:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Get user's files
router.get('/', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id || 'anonymous';
        const userFiles = Array.from(fileMetadata.values())
            .filter(file => file.userId === userId)
            .map(file => ({
                id: file.id,
                originalName: file.originalName,
                fileSize: file.fileSize,
                mimeType: file.mimeType,
                pageCount: file.pageCount,
                processingType: file.processingType,
                hasText: file.extractedText && file.extractedText.length > 0,
                textLength: file.extractedText ? file.extractedText.length : 0,
                uploadedAt: file.uploadedAt,
                status: file.status
            }))
            .sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));

        res.json({
            success: true,
            files: userFiles,
            total: userFiles.length
        });

    } catch (error) {
        console.error('Error getting files:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Get file details
router.get('/:id', authenticateToken, async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.user.id || 'anonymous';
        
        const file = fileMetadata.get(id);
        
        if (!file) {
            return res.status(404).json({
                success: false,
                error: 'File not found'
            });
        }

        if (file.userId !== userId) {
            return res.status(403).json({
                success: false,
                error: 'Access denied'
            });
        }

        res.json({
            success: true,
            file: {
                id: file.id,
                originalName: file.originalName,
                fileSize: file.fileSize,
                mimeType: file.mimeType,
                pageCount: file.pageCount,
                processingType: file.processingType,
                hasText: file.extractedText && file.extractedText.length > 0,
                textLength: file.extractedText ? file.extractedText.length : 0,
                uploadedAt: file.uploadedAt,
                metadata: file.metadata,
                status: file.status
            }
        });

    } catch (error) {
        console.error('Error getting file details:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Get file text content
router.get('/:id/text', authenticateToken, async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.user.id || 'anonymous';
        
        const file = fileMetadata.get(id);
        
        if (!file) {
            return res.status(404).json({
                success: false,
                error: 'File not found'
            });
        }

        if (file.userId !== userId) {
            return res.status(403).json({
                success: false,
                error: 'Access denied'
            });
        }

        res.json({
            success: true,
            text: file.extractedText || '',
            length: file.extractedText ? file.extractedText.length : 0
        });

    } catch (error) {
        console.error('Error getting file text:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Search in file text
router.post('/:id/search', authenticateToken, async (req, res) => {
    try {
        const { id } = req.params;
        const { query, caseSensitive = false, wholeWord = false } = req.body;
        const userId = req.user.id || 'anonymous';
        
        if (!query || query.trim().length === 0) {
            return res.status(400).json({
                success: false,
                error: 'Search query is required'
            });
        }

        const file = fileMetadata.get(id);
        
        if (!file) {
            return res.status(404).json({
                success: false,
                error: 'File not found'
            });
        }

        if (file.userId !== userId) {
            return res.status(403).json({
                success: false,
                error: 'Access denied'
            });
        }

        if (!file.extractedText) {
            return res.json({
                success: true,
                results: [],
                total: 0,
                message: 'No text content available for search'
            });
        }

        const results = fileService.searchInText(file.extractedText, query.trim(), {
            caseSensitive,
            wholeWord
        });

        res.json({
            success: true,
            results: results.slice(0, 50), // Limit to 50 results
            total: results.length,
            query: query.trim()
        });

    } catch (error) {
        console.error('Error searching file text:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Get file thumbnail
router.get('/:id/thumbnail', authenticateToken, async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.user.id || 'anonymous';
        
        const file = fileMetadata.get(id);
        
        if (!file) {
            return res.status(404).json({
                success: false,
                error: 'File not found'
            });
        }

        if (file.userId !== userId) {
            return res.status(403).json({
                success: false,
                error: 'Access denied'
            });
        }

        if (!file.thumbnailPath) {
            return res.status(404).json({
                success: false,
                error: 'Thumbnail not available'
            });
        }

        // Check if thumbnail file exists
        const thumbnailExists = await fileService.fileExists(file.thumbnailPath);
        if (!thumbnailExists) {
            return res.status(404).json({
                success: false,
                error: 'Thumbnail file not found'
            });
        }

        // Set appropriate headers
        res.setHeader('Content-Type', 'image/jpeg');
        res.setHeader('Cache-Control', 'public, max-age=86400'); // Cache for 1 day

        // Send the thumbnail file
        const thumbnailBuffer = await fs.readFile(file.thumbnailPath);
        res.send(thumbnailBuffer);

    } catch (error) {
        console.error('Error getting thumbnail:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Delete file
router.delete('/:id', authenticateToken, async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.user.id || 'anonymous';
        
        const file = fileMetadata.get(id);
        
        if (!file) {
            return res.status(404).json({
                success: false,
                error: 'File not found'
            });
        }

        if (file.userId !== userId) {
            return res.status(403).json({
                success: false,
                error: 'Access denied'
            });
        }

        // Delete physical files
        const deleted = await fileService.deleteFile(id, file.filePath, file.thumbnailPath);
        
        // Remove from metadata
        fileMetadata.delete(id);

        res.json({
            success: true,
            message: 'File deleted successfully',
            deleted: deleted
        });

    } catch (error) {
        console.error('Error deleting file:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

module.exports = router;