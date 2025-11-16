import { useState } from 'react';
import axios from 'axios';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { Plus, Folder, Trash2 } from 'lucide-react';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const PRESET_COLORS = [
  '#6366f1', // indigo
  '#8b5cf6', // violet
  '#ec4899', // pink
  '#f43f5e', // rose
  '#f59e0b', // amber
  '#10b981', // emerald
  '#06b6d4', // cyan
  '#3b82f6', // blue
];

export const CategoryManager = ({ categories, selectedCategory, onSelectCategory, onCategoriesChange }) => {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [newCategory, setNewCategory] = useState({ name: '', color: PRESET_COLORS[0] });
  const [loading, setLoading] = useState(false);

  const token = localStorage.getItem('token');

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      await axios.post(
        `${API}/categories`,
        { name: newCategory.name, color: newCategory.color },
        { headers: { 'Authorization': `Bearer ${token}` } }
      );
      
      toast.success('Category created!');
      setNewCategory({ name: '', color: PRESET_COLORS[0] });
      setIsDialogOpen(false);
      onCategoriesChange();
    } catch (error) {
      console.error('Error creating category:', error);
      toast.error('Failed to create category');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteCategory = async (categoryId) => {
    try {
      await axios.delete(`${API}/categories/${categoryId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      toast.success('Category deleted');
      if (selectedCategory === categoryId) {
        onSelectCategory(null);
      }
      onCategoriesChange();
    } catch (error) {
      console.error('Error deleting category:', error);
      toast.error('Failed to delete category');
    }
  };

  return (
    <>
      <Card className="shadow-sm border-slate-200">
        <CardHeader>
          <CardTitle className="flex items-center justify-between text-lg">
            <span className="flex items-center gap-2">
              <Folder className="w-5 h-5" />
              Categories
            </span>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setIsDialogOpen(true)}
              data-testid="add-category-button"
              className="hover:bg-blue-50"
            >
              <Plus className="w-4 h-4" />
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <button
            onClick={() => onSelectCategory(null)}
            className={`w-full text-left px-3 py-2 rounded-md transition-colors ${
              selectedCategory === null ? 'bg-blue-100 text-blue-700 font-medium' : 'hover:bg-slate-100 text-slate-700'
            }`}
            data-testid="category-all"
          >
            All Passwords
          </button>
          
          {categories.map((category) => (
            <div
              key={category.id}
              className={`flex items-center justify-between px-3 py-2 rounded-md transition-colors ${
                selectedCategory === category.id ? 'bg-blue-100' : 'hover:bg-slate-100'
              }`}
            >
              <button
                onClick={() => onSelectCategory(category.id)}
                className="flex items-center gap-2 flex-1 text-left"
                data-testid={`category-${category.id}`}
              >
                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: category.color }}></div>
                <span className={selectedCategory === category.id ? 'font-medium text-blue-700' : 'text-slate-700'}>
                  {category.name}
                </span>
              </button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => handleDeleteCategory(category.id)}
                className="hover:bg-red-50 hover:text-red-600"
                data-testid={`delete-category-${category.id}`}
              >
                <Trash2 className="w-3 h-3" />
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create New Category</DialogTitle>
            <DialogDescription>Add a new category to organize your passwords</DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateCategory} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="categoryName">Category Name</Label>
              <Input
                id="categoryName"
                value={newCategory.name}
                onChange={(e) => setNewCategory({ ...newCategory, name: e.target.value })}
                required
                placeholder="e.g., Work, Personal, Banking"
                data-testid="category-name-input"
              />
            </div>

            <div className="space-y-2">
              <Label>Color</Label>
              <div className="flex gap-2 flex-wrap">
                {PRESET_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setNewCategory({ ...newCategory, color })}
                    className={`w-8 h-8 rounded-full border-2 transition-transform hover:scale-110 ${
                      newCategory.color === color ? 'border-slate-900 scale-110' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: color }}
                    data-testid={`category-color-${color}`}
                  />
                ))}
              </div>
            </div>

            <div className="flex gap-3">
              <Button type="submit" className="flex-1 bg-gradient-to-r from-blue-600 to-indigo-600" disabled={loading} data-testid="submit-category">
                {loading ? 'Creating...' : 'Create Category'}
              </Button>
              <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)} data-testid="cancel-category">
                Cancel
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default CategoryManager;
