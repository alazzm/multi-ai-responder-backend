const jwt = require('jsonwebtoken');
const fs = require('fs').promises;
const path = require('path');
const crypto = require('crypto');

class AuthService {
  constructor() {
    this.adminUsersFile = path.join(__dirname, '../data/admin-users.json');
    this.maxLoginAttempts = 5;
    this.lockoutDuration = 15 * 60 * 1000; // 15 minutes
    this.jwtExpiry = '1h';
  }

  // Password hashing using Node.js crypto
  hashPassword(password) {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
    return `${salt}:${hash}`;
  }

  verifyPassword(password, storedHash) {
    const [salt, hash] = storedHash.split(':');
    const verifyHash = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
    return hash === verifyHash;
  }

  async loadAdminUsers() {
    try {
      const data = await fs.readFile(this.adminUsersFile, 'utf8');
      return JSON.parse(data);
    } catch (error) {
      throw new Error('Failed to load admin users');
    }
  }

  async saveAdminUsers(data) {
    try {
      await fs.writeFile(this.adminUsersFile, JSON.stringify(data, null, 2));
    } catch (error) {
      throw new Error('Failed to save admin users');
    }
  }

  async getJwtSecret() {
    const adminData = await this.loadAdminUsers();
    if (!adminData.settings.jwtSecret) {
      // Generate a new JWT secret
      const secret = crypto.randomBytes(64).toString('hex');
      adminData.settings.jwtSecret = secret;
      await this.saveAdminUsers(adminData);
      return secret;
    }
    return adminData.settings.jwtSecret;
  }

  async setupInitialAdmin(username, email, password) {
    const adminData = await this.loadAdminUsers();
    
    if (!adminData.settings.requiresSetup) {
      throw new Error('Admin already set up');
    }

    const passwordHash = this.hashPassword(password);
    const adminId = crypto.randomBytes(16).toString('hex');

    adminData.admins[0] = {
      id: adminId,
      username,
      email,
      passwordHash,
      role: 'super_admin',
      isActive: true,
      lastLogin: null,
      loginAttempts: 0,
      lockedUntil: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    adminData.settings.requiresSetup = false;
    await this.saveAdminUsers(adminData);

    return { success: true, message: 'Admin setup completed successfully' };
  }

  async authenticateAdmin(username, password) {
    const adminData = await this.loadAdminUsers();
    const admin = adminData.admins.find(a => a.username === username || a.email === username);

    if (!admin) {
      throw new Error('Invalid credentials');
    }

    if (!admin.isActive) {
      throw new Error('Account is disabled');
    }

    // Check if account is locked
    if (admin.lockedUntil && new Date(admin.lockedUntil) > new Date()) {
      throw new Error('Account is temporarily locked due to multiple failed login attempts');
    }

    // Verify password
    const isPasswordValid = this.verifyPassword(password, admin.passwordHash);
    
    if (!isPasswordValid) {
      // Increment login attempts
      admin.loginAttempts = (admin.loginAttempts || 0) + 1;
      
      if (admin.loginAttempts >= this.maxLoginAttempts) {
        admin.lockedUntil = new Date(Date.now() + this.lockoutDuration).toISOString();
      }
      
      admin.updatedAt = new Date().toISOString();
      await this.saveAdminUsers(adminData);
      
      throw new Error('Invalid credentials');
    }

    // Reset login attempts on successful login
    admin.loginAttempts = 0;
    admin.lockedUntil = null;
    admin.lastLogin = new Date().toISOString();
    admin.updatedAt = new Date().toISOString();
    await this.saveAdminUsers(adminData);

    // Generate JWT token
    const jwtSecret = await this.getJwtSecret();
    const token = jwt.sign(
      { 
        id: admin.id, 
        username: admin.username, 
        role: admin.role 
      },
      jwtSecret,
      { expiresIn: this.jwtExpiry }
    );

    return {
      token,
      admin: {
        id: admin.id,
        username: admin.username,
        email: admin.email,
        role: admin.role,
        lastLogin: admin.lastLogin
      }
    };
  }

  async verifyToken(token) {
    try {
      const jwtSecret = await this.getJwtSecret();
      const decoded = jwt.verify(token, jwtSecret);
      
      // Verify admin still exists and is active
      const adminData = await this.loadAdminUsers();
      const admin = adminData.admins.find(a => a.id === decoded.id);
      
      if (!admin || !admin.isActive) {
        throw new Error('Admin not found or inactive');
      }

      return decoded;
    } catch (error) {
      throw new Error('Invalid token');
    }
  }

  async changePassword(adminId, currentPassword, newPassword) {
    const adminData = await this.loadAdminUsers();
    const admin = adminData.admins.find(a => a.id === adminId);

    if (!admin) {
      throw new Error('Admin not found');
    }

    const isCurrentPasswordValid = this.verifyPassword(currentPassword, admin.passwordHash);
    if (!isCurrentPasswordValid) {
      throw new Error('Current password is incorrect');
    }

    admin.passwordHash = this.hashPassword(newPassword);
    admin.updatedAt = new Date().toISOString();
    await this.saveAdminUsers(adminData);

    return { success: true, message: 'Password changed successfully' };
  }

  async requiresSetup() {
    const adminData = await this.loadAdminUsers();
    return adminData.settings.requiresSetup;
  }
}

module.exports = new AuthService();
