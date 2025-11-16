import { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Eye, EyeOff, Copy, Edit2, Trash2, Globe, User, Calendar, AlertTriangle } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

export const PasswordCard = ({ password, categories, onEdit, onDelete }) => {
  const [showPassword, setShowPassword] = useState(false);
  const [decryptedPassword, setDecryptedPassword] = useState('');
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  const decryptPassword = async () => {
    try {
      const rawMasterPassword = sessionStorage.getItem('rawMasterPassword');
      if (!rawMasterPassword) {
        toast.error('Master password not found in session');
        return;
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
        ['decrypt']
      );

      const encryptedData = Uint8Array.from(atob(password.encrypted_password), c => c.charCodeAt(0));
      const iv = encryptedData.slice(0, 12);
      const ciphertext = encryptedData.slice(12);

      const decrypted = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv },
        key,
        ciphertext
      );

      const decoder = new TextDecoder();
      const decryptedText = decoder.decode(decrypted);
      setDecryptedPassword(decryptedText);
    } catch (error) {
      console.error('Decryption error:', error);
      toast.error('Failed to decrypt password');
    }
  };

  const handleTogglePassword = () => {
    if (!showPassword) {
      decryptPassword();
    }
    setShowPassword(!showPassword);
  };

  const handleCopyPassword = async () => {
    if (!decryptedPassword) {
      await decryptPassword();
    }
    
    const rawMasterPassword = sessionStorage.getItem('rawMasterPassword');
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
      ['decrypt']
    );

    const encryptedData = Uint8Array.from(atob(password.encrypted_password), c => c.charCodeAt(0));
    const iv = encryptedData.slice(0, 12);
    const ciphertext = encryptedData.slice(12);

    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      key,
      ciphertext
    );

    const decoder = new TextDecoder();
    const pwd = decoder.decode(decrypted);
    
    await navigator.clipboard.writeText(pwd);
    toast.success('Password copied to clipboard!');
  };

  const category = categories.find(c => c.id === password.category_id);
  
  const isExpiring = password.expiry_date && 
    new Date(password.expiry_date) <= new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  
  const isExpired = password.expiry_date && new Date(password.expiry_date) < new Date();

  return (
    <>
      <Card className="hover:shadow-lg transition-shadow border-l-4" style={{ borderLeftColor: category?.color || '#6366f1' }} data-testid={`password-card-${password.id}`}>
        <CardContent className="p-6">
          <div className="flex items-start justify-between mb-4">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-2">
                <h3 className="text-lg font-semibold text-slate-800" data-testid="password-title">{password.title}</h3>
                {category && (
                  <Badge variant="secondary" style={{ backgroundColor: `${category.color}20`, color: category.color }}>
                    {category.name}
                  </Badge>
                )}
                {isExpired && (
                  <Badge variant="destructive" className="gap-1">
                    <AlertTriangle className="w-3 h-3" />
                    Expired
                  </Badge>
                )}
                {!isExpired && isExpiring && (
                  <Badge variant="outline" className="gap-1 border-amber-300 text-amber-700">
                    <AlertTriangle className="w-3 h-3" />
                    Expiring Soon
                  </Badge>
                )}
              </div>
              
              {password.username && (
                <div className="flex items-center gap-2 text-sm text-slate-600 mb-2">
                  <User className="w-4 h-4" />
                  <span data-testid="password-username">{password.username}</span>
                </div>
              )}
              
              {password.url && (
                <div className="flex items-center gap-2 text-sm text-slate-600 mb-2">
                  <Globe className="w-4 h-4" />
                  <a href={password.url} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline" data-testid="password-url">
                    {password.url}
                  </a>
                </div>
              )}

              {password.expiry_date && (
                <div className="flex items-center gap-2 text-sm text-slate-600">
                  <Calendar className="w-4 h-4" />
                  <span>Expires: {new Date(password.expiry_date).toLocaleDateString()}</span>
                </div>
              )}
            </div>

            <div className="flex gap-2">
              <Button
                size="sm"
                variant="ghost"
                onClick={handleTogglePassword}
                data-testid="toggle-password-visibility"
                className="hover:bg-blue-50"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={handleCopyPassword}
                data-testid="copy-password"
                className="hover:bg-green-50"
              >
                <Copy className="w-4 h-4" />
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => onEdit(password)}
                data-testid="edit-password"
                className="hover:bg-amber-50"
              >
                <Edit2 className="w-4 h-4" />
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setShowDeleteDialog(true)}
                data-testid="delete-password"
                className="hover:bg-red-50 hover:text-red-600"
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          </div>

          {showPassword && (
            <div className="mt-4 p-3 bg-slate-100 rounded-md border border-slate-200">
              <p className="text-sm font-mono text-slate-800" data-testid="decrypted-password">{decryptedPassword}</p>
            </div>
          )}

          {password.notes && (
            <div className="mt-4 pt-4 border-t border-slate-200">
              <p className="text-sm text-slate-600">{password.notes}</p>
            </div>
          )}
        </CardContent>
      </Card>

      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Password</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{password.title}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="cancel-delete">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                onDelete(password.id);
                setShowDeleteDialog(false);
              }}
              className="bg-red-600 hover:bg-red-700"
              data-testid="confirm-delete"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

export default PasswordCard;
