/**
 * Authentication Service for ELS Dashboard
 * - JWT Token Management
 * - User Login/Logout
 * - Role-Based Access Control
 */

const API_BASE_URL = `${import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001/api'}/auth`;

class AuthService {
  constructor() {
    this.tokenKey = 'els_token';
    this.userKey = 'els_user';
  }

  /**
   * Login with email and password
   */
  async login(email, password) {
    try {
      const response = await fetch(`${API_BASE_URL}/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Login failed');
      }

      // Store token and user info
      // Backend returns: accessToken, userData (not token, user)
      const token = data.accessToken || data.token;
      const user = data.userData || data.user;

      localStorage.setItem(this.tokenKey, token);
      localStorage.setItem(this.userKey, JSON.stringify(user));

      return { success: true, user, token };
    } catch (error) {
      console.error('Login error:', error);
      throw error;
    }
  }

  /**
   * Logout
   */
  async logout() {
    try {
      const token = this.getToken();

      if (token) {
        await fetch(`${API_BASE_URL}/logout`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
          },
        });
      }
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      // Always clear local storage
      localStorage.removeItem(this.tokenKey);
      localStorage.removeItem(this.userKey);
    }
  }

  /**
   * Get current user from local storage
   */
  getUser() {
    const userStr = localStorage.getItem(this.userKey);
    return userStr ? JSON.parse(userStr) : null;
  }

  /**
   * Get JWT token
   */
  getToken() {
    return localStorage.getItem(this.tokenKey);
  }

  /**
   * Check if user is authenticated
   */
  isAuthenticated() {
    return !!this.getToken();
  }

  /**
   * Check if user has specific role
   */
  hasRole(role) {
    const user = this.getUser();
    return user && user.role === role;
  }

  /**
   * Check if user has permission
   */
  hasPermission(resource, action) {
    const user = this.getUser();
    if (!user || !user.permissions) return false;

    const resourcePerms = user.permissions[resource];
    return resourcePerms && resourcePerms.includes(action);
  }

  /**
   * Get user info from API
   */
  async me() {
    try {
      const token = this.getToken();

      if (!token) {
        throw new Error('No token found');
      }

      const response = await fetch(`${API_BASE_URL}/me`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Failed to fetch user info');
      }

      // Update local storage
      localStorage.setItem(this.userKey, JSON.stringify(data.user));

      return data.user;
    } catch (error) {
      console.error('Get user info error:', error);
      // If token is invalid, clear storage
      this.logout();
      throw error;
    }
  }
}

export default new AuthService();
