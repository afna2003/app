import { useState, useEffect } from 'react';
import axios from 'axios';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { RefreshCw, Copy } from 'lucide-react';
import PasswordStrengthIndicator from './PasswordStrengthIndicator';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export const PasswordFormDialog = ({ open, onOpenChange, password, categories, onSuccess }) => {
  const [formData, setFormData] = useState({
    title: '',
    username: '',
    password: '',
    url: '',
    notes: '',
    category_id: '',
    expiry_days: ''
  });
  const [loading, setLoading] = useState(false);
  const [generatedPassword, setGeneratedPassword] = useState('');

  useEffect(() => {
    if (password) {
      setFormData({
        title: password.title,
        username: password.username || '',
        password: '',
        url: password.url || '',
        notes: password.notes || '',
        category_id: password.category_id || '',
        expiry_days: ''
      });
    } else {
      setFormData({
        title: '',
        username: '',
        password: '',
        url: '',
        notes: '',
        category_id: '',
        expiry_days: ''
      });
    }
  }, [password, open]);

  const generatePassword = () => {
    const length = 16;
    const charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*()_+-=[]{}|;:,.<>?';
    let password = '';
    
    // Ensure at least one of each type
    password += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[Math.floor(Math.random() * 26)];
    password += 'abcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 26)];
    password += '0123456789'[Math.floor(Math.random() * 10)];
    password += '!@#$%^&*()_+-='[Math.floor(Math.random() * 14)];
    
    for (let i = password.length; i < length; i++) {
      password += charset[Math.floor(Math.random() * charset.length)];
    }
    
    // Shuffle
    password = password.split('').sort(() => Math.random() - 0.5).join('');
    
    setGeneratedPassword(password);
    setFormData({ ...formData, password });
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(generatedPassword);
    toast.success('Password copied to clipboard!');
  };

  const encryptPassword = async (plainPassword) => {
    try {
      const rawMasterPassword = sessionStorage.getItem('rawMasterPassword');
      if (!rawMasterPassword) {
        throw new Error('Master password not found');
      }

      const encoder = new TextEncoder();
      const keyMaterial = await crypto.subtle.importKey(
        'raw',
        encoder.encode(rawMasterPassword),
        'PBKDF2',
        false,
        ['deriveBits', 'deriveKey']
      );

      const key = await crypto.subtle.deriveKey(
        {
          name: 'PBKDF2',
          salt: encoder.encode('lockvault-salt'),
          iterations: 100000,
          hash: 'SHA-256'
        },
        keyMaterial,
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt']
      );

      const iv = crypto.getRandomValues(new Uint8Array(12));
      const encrypted = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv },
        key,
        encoder.encode(plainPassword)
      );

      const combined = new Uint8Array(iv.length + encrypted.byteLength);
      combined.set(iv);
      combined.set(new Uint8Array(encrypted), iv.length);

      return btoa(String.fromCharCode(...combined));
    } catch (error) {
      console.error('Encryption error:', error);
      throw error;
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (!formData.password) {
        toast.error('Password is required');
        setLoading(false);
        return;
      }

      const encryptedPassword = await encryptPassword(formData.password);
      const token = localStorage.getItem('token');

      const data = {
        title: formData.title,
        username: formData.username || null,
        encrypted_password: encryptedPassword,
        url: formData.url || null,
        notes: formData.notes || null,
        category_id: formData.category_id || null,
        expiry_days: formData.expiry_days ? parseInt(formData.expiry_days) : null
      };

      if (password) {
        await axios.put(`${API}/passwords/${password.id}`, data, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        toast.success('Password updated!');
      } else {
        await axios.post(`${API}/passwords`, data, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        toast.success('Password added!');
      }

      onSuccess();
    } catch (error) {
      console.error('Error saving password:', error);
      toast.error('Failed to save password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{password ? 'Edit Password' : 'Add New Password'}</DialogTitle>
          <DialogDescription>
            {password ? 'Update your password details' : 'Add a new password to your vault'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="title">Title *</Label>
            <Input
              id="title"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              required
              placeholder="e.g., Gmail Account"
              data-testid="password-form-title"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="username">Username / Email</Label>
            <Input
              id="username"
              value={formData.username}
              onChange={(e) => setFormData({ ...formData, username: e.target.value })}
              placeholder="user@example.com"
              data-testid="password-form-username"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">Password *</Label>
            <div className="flex gap-2">
              <Input
                id="password"
                type="password"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                required
                placeholder="Enter or generate password"
                data-testid="password-form-password"
                className="flex-1"
              />
              <Button type="button" onClick={generatePassword} variant="outline" data-testid="generate-password-button">
                <RefreshCw className="w-4 h-4" />
              </Button>
              {generatedPassword && (
                <Button type="button" onClick={copyToClipboard} variant="outline" data-testid="copy-generated-password">
                  <Copy className="w-4 h-4" />
                </Button>
              )}
            </div>
            {formData.password && <PasswordStrengthIndicator password={formData.password} />}
          </div>

          <div className="space-y-2">
            <Label htmlFor="url">Website URL</Label>
            <Input
              id="url"
              type="url"
              value={formData.url}
              onChange={(e) => setFormData({ ...formData, url: e.target.value })}
              placeholder="https://example.com"
              data-testid="password-form-url"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="category">Category</Label>
            <Select value={formData.category_id} onValueChange={(value) => setFormData({ ...formData, category_id: value })}>
              <SelectTrigger data-testid="password-form-category">
                <SelectValue placeholder="Select a category" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((category) => (
                  <SelectItem key={category.id} value={category.id}>
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: category.color }}></div>
                      {category.name}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="expiry_days">Expiry (days from now)</Label>
            <Input
              id="expiry_days"
              type="number"
              min="1"
              value={formData.expiry_days}
              onChange={(e) => setFormData({ ...formData, expiry_days: e.target.value })}
              placeholder="e.g., 90"
              data-testid="password-form-expiry"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              placeholder="Additional notes..."
              rows={3}
              data-testid="password-form-notes"
            />
          </div>

          <div className="flex gap-3 pt-4">
            <Button type="submit" className="flex-1 bg-gradient-to-r from-blue-600 to-indigo-600" disabled={loading} data-testid="submit-password-form">
              {loading ? 'Saving...' : (password ? 'Update Password' : 'Add Password')}
            </Button>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} data-testid="cancel-password-form">
              Cancel
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default PasswordFormDialog;
