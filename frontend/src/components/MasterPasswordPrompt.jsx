import { useState } from 'react';
import axios from 'axios';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'sonner';
import { Key, Shield, LogOut } from 'lucide-react';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export const MasterPasswordPrompt = ({ onVerified, onLogout }) => {
  const [masterPassword, setMasterPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const hashPassword = async (password) => {
    const encoder = new TextEncoder();
    const data = encoder.encode(password);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const masterPasswordHash = await hashPassword(masterPassword);
      const token = localStorage.getItem('token');
      
      await axios.post(
        `${API}/auth/verify-master-password`,
        { master_password_hash: masterPasswordHash },
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        }
      );
      
      sessionStorage.setItem('masterPasswordHash', masterPasswordHash);
      sessionStorage.setItem('rawMasterPassword', masterPassword);
      toast.success('Vault unlocked!');
      onVerified();
    } catch (error) {
      console.error('Verification error:', error);
      toast.error('Invalid master password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 mb-4 shadow-lg animate-pulse">
            <Shield className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-slate-800" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
            Unlock Your Vault
          </h1>
        </div>

        <Card className="shadow-xl border-0 backdrop-blur-sm bg-white/90">
          <CardHeader>
            <CardTitle className="text-xl">Enter Master Password</CardTitle>
            <CardDescription>
              Your master password is required to decrypt and access your passwords
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="masterPassword" className="flex items-center gap-2">
                  <Key className="w-4 h-4" />
                  Master Password
                </Label>
                <Input
                  id="masterPassword"
                  type="password"
                  placeholder="••••••••"
                  value={masterPassword}
                  onChange={(e) => setMasterPassword(e.target.value)}
                  required
                  autoFocus
                  data-testid="master-password-unlock-input"
                  className="transition-all focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex gap-3">
                <Button 
                  type="submit" 
                  className="flex-1 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-md"
                  disabled={loading}
                  data-testid="unlock-vault-button"
                >
                  {loading ? 'Verifying...' : 'Unlock Vault'}
                </Button>
                <Button 
                  type="button"
                  variant="outline"
                  onClick={onLogout}
                  data-testid="logout-button-master"
                  className="hover:bg-red-50 hover:text-red-600 hover:border-red-300"
                >
                  <LogOut className="w-4 h-4" />
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default MasterPasswordPrompt;
