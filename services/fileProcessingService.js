// File Processing Service
// Location: backend/services/fileProcessingService.js

const fs = require('fs').promises;
const path = require('path');
const sharp = require('sharp');
const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');
const { v4: uuidv4 } = require('uuid');

class FileProcessingService {
    constructor() {
        this.uploadDir = path.join(__dirname, '../uploads');
        this.thumbnailDir = path.join(this.uploadDir, 'thumbnails');
        this.allowedTypes = {
            image: ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp'],
            document: ['pdf', 'doc', 'docx', 'txt'],
            spreadsheet: ['xlsx', 'xls', 'csv']
        };
        this.maxFileSize = 50 * 1024 * 1024; // 50MB
        
        this.ensureDirectories();
    }

    async ensureDirectories() {
        try {
            await fs.mkdir(this.uploadDir, { recursive: true });
            await fs.mkdir(this.thumbnailDir, { recursive: true });
        } catch (error) {
            console.error('Error creating directories:', error);
        }
    }

    async processFile(fileBuffer, originalName, mimeType) {
        const fileId = uuidv4();
        const fileExtension = path.extname(originalName).toLowerCase();
        const fileName = `${fileId}${fileExtension}`;
        const filePath = path.join(this.uploadDir, fileName);

        try {
            // Validate file
            await this.validateFile(fileBuffer, fileExtension, mimeType);

            // Save file
            await fs.writeFile(filePath, fileBuffer);

            // Process based on file type
            const processingResult = await this.processFileByType(filePath, fileExtension, mimeType);

            // Generate thumbnail if applicable
            const thumbnailPath = await this.generateThumbnail(filePath, fileExtension, fileId);

            return {
                fileId,
                originalName,
                fileName,
                filePath,
                thumbnailPath,
                fileSize: fileBuffer.length,
                mimeType,
                ...processingResult
            };

        } catch (error) {
            // Clean up on error
            try {
                await fs.unlink(filePath);
            } catch (cleanupError) {
                console.error('Error cleaning up file:', cleanupError);
            }
            throw error;
        }
    }

    async validateFile(fileBuffer, fileExtension, mimeType) {
        // Check file size
        if (fileBuffer.length > this.maxFileSize) {
            throw new Error(`File size exceeds maximum allowed size of ${this.maxFileSize / (1024 * 1024)}MB`);
        }

        // Check file extension
        const ext = fileExtension.substring(1); // Remove dot
        const isValidType = Object.values(this.allowedTypes).some(types => types.includes(ext));
        
        if (!isValidType) {
            throw new Error(`File type ${ext} is not supported`);
        }

        // Basic MIME type validation
        const expectedMimeTypes = {
            'pdf': 'application/pdf',
            'jpg': 'image/jpeg',
            'jpeg': 'image/jpeg',
            'png': 'image/png',
            'gif': 'image/gif',
            'doc': 'application/msword',
            'docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        };

        if (expectedMimeTypes[ext] && mimeType !== expectedMimeTypes[ext]) {
            console.warn(`MIME type mismatch: expected ${expectedMimeTypes[ext]}, got ${mimeType}`);
        }
    }

    async processFileByType(filePath, fileExtension, mimeType) {
        const ext = fileExtension.substring(1).toLowerCase();
        
        try {
            switch (ext) {
                case 'pdf':
                    return await this.processPDF(filePath);
                case 'doc':
                case 'docx':
                    return await this.processWordDocument(filePath);
                case 'txt':
                    return await this.processTextFile(filePath);
                case 'jpg':
                case 'jpeg':
                case 'png':
                case 'gif':
                case 'bmp':
                case 'webp':
                    return await this.processImage(filePath);
                default:
                    return { extractedText: '', pageCount: 0, processingType: 'unsupported' };
            }
        } catch (error) {
            console.error(`Error processing ${ext} file:`, error);
            return { 
                extractedText: '', 
                pageCount: 0, 
                processingType: 'error',
                error: error.message 
            };
        }
    }

    async processPDF(filePath) {
        try {
            const fileBuffer = await fs.readFile(filePath);
            const pdfData = await pdfParse(fileBuffer);
            
            return {
                extractedText: pdfData.text,
                pageCount: pdfData.numpages,
                processingType: 'pdf',
                metadata: {
                    info: pdfData.info,
                    version: pdfData.version
                }
            };
        } catch (error) {
            throw new Error(`PDF processing failed: ${error.message}`);
        }
    }

    async processWordDocument(filePath) {
        try {
            const result = await mammoth.extractRawText({ path: filePath });
            
            return {
                extractedText: result.value,
                pageCount: 1, // Word docs don't have fixed pages
                processingType: 'word',
                warnings: result.messages
            };
        } catch (error) {
            throw new Error(`Word document processing failed: ${error.message}`);
        }
    }

    async processTextFile(filePath) {
        try {
            const text = await fs.readFile(filePath, 'utf8');
            
            return {
                extractedText: text,
                pageCount: 1,
                processingType: 'text'
            };
        } catch (error) {
            throw new Error(`Text file processing failed: ${error.message}`);
        }
    }

    async processImage(filePath) {
        try {
            const metadata = await sharp(filePath).metadata();
            
            return {
                extractedText: '', // OCR would go here
                pageCount: 1,
                processingType: 'image',
                metadata: {
                    width: metadata.width,
                    height: metadata.height,
                    format: metadata.format,
                    space: metadata.space,
                    channels: metadata.channels,
                    depth: metadata.depth,
                    density: metadata.density
                }
            };
        } catch (error) {
            throw new Error(`Image processing failed: ${error.message}`);
        }
    }

    async generateThumbnail(filePath, fileExtension, fileId) {
        const ext = fileExtension.substring(1).toLowerCase();
        const thumbnailPath = path.join(this.thumbnailDir, `${fileId}.jpg`);

        try {
            if (this.allowedTypes.image.includes(ext)) {
                // Generate thumbnail for images
                await sharp(filePath)
                    .resize(300, 300, { 
                        fit: 'inside',
                        withoutEnlargement: true 
                    })
                    .jpeg({ quality: 80 })
                    .toFile(thumbnailPath);
                
                return thumbnailPath;
            } else if (ext === 'pdf') {
                // For PDFs, you'd need pdf2pic or similar
                // This is a placeholder - implement based on your needs
                return null;
            } else {
                // Default thumbnail for documents
                return null;
            }
        } catch (error) {
            console.error('Error generating thumbnail:', error);
            return null;
        }
    }

    async deleteFile(fileId, filePath, thumbnailPath) {
        try {
            if (filePath && await this.fileExists(filePath)) {
                await fs.unlink(filePath);
            }
            
            if (thumbnailPath && await this.fileExists(thumbnailPath)) {
                await fs.unlink(thumbnailPath);
            }
            
            return true;
        } catch (error) {
            console.error('Error deleting file:', error);
            return false;
        }
    }

    async fileExists(filePath) {
        try {
            await fs.access(filePath);
            return true;
        } catch {
            return false;
        }
    }

    // Utility method to get file info
    async getFileInfo(filePath) {
        try {
            const stats = await fs.stat(filePath);
            return {
                size: stats.size,
                created: stats.birthtime,
                modified: stats.mtime,
                accessed: stats.atime
            };
        } catch (error) {
            throw new Error(`Cannot get file info: ${error.message}`);
        }
    }

    // Method to extract specific pages from PDF
    async extractPDFPages(filePath, pageNumbers) {
        // This would require pdf-lib for advanced PDF manipulation
        // Placeholder for future implementation
        throw new Error('PDF page extraction not yet implemented');
    }

    // Method to search within extracted text
    searchInText(text, query, options = {}) {
        const { caseSensitive = false, wholeWord = false } = options;
        
        let searchText = caseSensitive ? text : text.toLowerCase();
        let searchQuery = caseSensitive ? query : query.toLowerCase();
        
        if (wholeWord) {
            const regex = new RegExp(`\\b${searchQuery}\\b`, caseSensitive ? 'g' : 'gi');
            const matches = [...searchText.matchAll(regex)];
            return matches.map(match => ({
                index: match.index,
                text: match[0],
                context: this.getContext(text, match.index, 100)
            }));
        } else {
            const results = [];
            let index = searchText.indexOf(searchQuery);
            
            while (index !== -1) {
                results.push({
                    index,
                    text: text.substring(index, index + query.length),
                    context: this.getContext(text, index, 100)
                });
                index = searchText.indexOf(searchQuery, index + 1);
            }
            
            return results;
        }
    }

    getContext(text, index, contextLength) {
        const start = Math.max(0, index - contextLength);
        const end = Math.min(text.length, index + contextLength);
        return text.substring(start, end);
    }
}

module.exports = FileProcessingService;