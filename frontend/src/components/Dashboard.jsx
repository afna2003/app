import { useState, useEffect } from 'react';
import axios from 'axios';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { Plus, Search, LogOut, Shield, Folder, AlertCircle } from 'lucide-react';
import PasswordCard from './PasswordCard';
import PasswordFormDialog from './PasswordFormDialog';
import CategoryManager from './CategoryManager';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export const Dashboard = ({ user, onLogout }) => {
  const [passwords, setPasswords] = useState([]);
  const [categories, setCategories] = useState([]);
  const [filteredPasswords, setFilteredPasswords] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingPassword, setEditingPassword] = useState(null);
  const [loading, setLoading] = useState(true);

  const token = localStorage.getItem('token');

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    filterPasswords();
  }, [passwords, searchQuery, selectedCategory]);

  const fetchData = async () => {
    try {
      const [passwordsRes, categoriesRes] = await Promise.all([
        axios.get(`${API}/passwords`, {
          headers: { 'Authorization': `Bearer ${token}` }
        }),
        axios.get(`${API}/categories`, {
          headers: { 'Authorization': `Bearer ${token}` }
        })
      ]);
      
      setPasswords(passwordsRes.data);
      setCategories(categoriesRes.data);
    } catch (error) {
      console.error('Error fetching data:', error);
      toast.error('Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  const filterPasswords = () => {
    let filtered = passwords;

    if (searchQuery) {
      filtered = filtered.filter(pwd => 
        pwd.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        pwd.username?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        pwd.url?.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    if (selectedCategory) {
      filtered = filtered.filter(pwd => pwd.category_id === selectedCategory);
    }

    setFilteredPasswords(filtered);
  };

  const handleAddPassword = () => {
    setEditingPassword(null);
    setIsFormOpen(true);
  };

  const handleEditPassword = (password) => {
    setEditingPassword(password);
    setIsFormOpen(true);
  };

  const handleDeletePassword = async (passwordId) => {
    try {
      await axios.delete(`${API}/passwords/${passwordId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      setPasswords(passwords.filter(p => p.id !== passwordId));
      toast.success('Password deleted');
    } catch (error) {
      console.error('Error deleting password:', error);
      toast.error('Failed to delete password');
    }
  };

  const handleFormSuccess = () => {
    setIsFormOpen(false);
    setEditingPassword(null);
    fetchData();
  };

  const getExpiringPasswords = () => {
    const now = new Date();
    const sevenDaysFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    
    return passwords.filter(pwd => {
      if (!pwd.expiry_date) return false;
      const expiryDate = new Date(pwd.expiry_date);
      return expiryDate <= sevenDaysFromNow && expiryDate > now;
    });
  };

  const expiringPasswords = getExpiringPasswords();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-blue-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50">
      {/* Header */}
      <header className="bg-white/90 backdrop-blur-sm border-b border-slate-200 sticky top-0 z-50 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center shadow-md">
                <Shield className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-slate-800" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
                  LockVault
                </h1>
                <p className="text-xs text-slate-500">{user.email}</p>
              </div>
            </div>
            <Button
              variant="outline"
              onClick={onLogout}
              className="hover:bg-red-50 hover:text-red-600 hover:border-red-300"
              data-testid="logout-button"
            >
              <LogOut className="w-4 h-4 mr-2" />
              Logout
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Expiring Passwords Alert */}
        {expiringPasswords.length > 0 && (
          <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-lg flex items-start gap-3" data-testid="expiring-passwords-alert">
            <AlertCircle className="w-5 h-5 text-amber-600 mt-0.5" />
            <div>
              <h3 className="font-semibold text-amber-900">Password Expiry Reminder</h3>
              <p className="text-sm text-amber-700">
                {expiringPasswords.length} password{expiringPasswords.length > 1 ? 's' : ''} expiring within 7 days
              </p>
            </div>
          </div>
        )}

        {/* Actions Bar */}
        <div className="mb-6 flex flex-col sm:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-slate-400" />
            <Input
              type="text"
              placeholder="Search passwords..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 bg-white"
              data-testid="search-input"
            />
          </div>
          <Button
            onClick={handleAddPassword}
            className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-md"
            data-testid="add-password-button"
          >
            <Plus className="w-4 h-4 mr-2" />
            Add Password
          </Button>
        </div>

        <div className="grid lg:grid-cols-4 gap-6">
          {/* Sidebar */}
          <div className="lg:col-span-1">
            <CategoryManager
              categories={categories}
              selectedCategory={selectedCategory}
              onSelectCategory={setSelectedCategory}
              onCategoriesChange={fetchData}
            />
          </div>

          {/* Password List */}
          <div className="lg:col-span-3">
            {filteredPasswords.length === 0 ? (
              <div className="text-center py-12 bg-white rounded-lg shadow-sm border border-slate-200">
                <Folder className="w-16 h-16 mx-auto text-slate-300 mb-4" />
                <h3 className="text-lg font-semibold text-slate-700 mb-2">No passwords found</h3>
                <p className="text-slate-500 mb-4">
                  {searchQuery || selectedCategory ? 'Try adjusting your filters' : 'Start by adding your first password'}
                </p>
                {!searchQuery && !selectedCategory && (
                  <Button onClick={handleAddPassword} className="bg-gradient-to-r from-blue-600 to-indigo-600">
                    <Plus className="w-4 h-4 mr-2" />
                    Add Password
                  </Button>
                )}
              </div>
            ) : (
              <div className="grid gap-4">
                {filteredPasswords.map((password) => (
                  <PasswordCard
                    key={password.id}
                    password={password}
                    categories={categories}
                    onEdit={handleEditPassword}
                    onDelete={handleDeletePassword}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </main>

      <PasswordFormDialog
        open={isFormOpen}
        onOpenChange={setIsFormOpen}
        password={editingPassword}
        categories={categories}
        onSuccess={handleFormSuccess}
      />
    </div>
  );
};

export default Dashboard;
