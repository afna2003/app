import { useMemo } from 'react';
import { Progress } from '@/components/ui/progress';

export const PasswordStrengthIndicator = ({ password }) => {
  const strength = useMemo(() => {
    if (!password) return { score: 0, label: 'None', color: 'bg-slate-300' };
    
    let score = 0;
    
    // Length check
    if (password.length >= 8) score += 20;
    if (password.length >= 12) score += 10;
    if (password.length >= 16) score += 10;
    
    // Character variety
    if (/[a-z]/.test(password)) score += 15;
    if (/[A-Z]/.test(password)) score += 15;
    if (/[0-9]/.test(password)) score += 15;
    if (/[^a-zA-Z0-9]/.test(password)) score += 15;
    
    // Determine label and color
    let label, color;
    if (score < 30) {
      label = 'Weak';
      color = 'bg-red-500';
    } else if (score < 50) {
      label = 'Fair';
      color = 'bg-orange-500';
    } else if (score < 70) {
      label = 'Good';
      color = 'bg-yellow-500';
    } else if (score < 90) {
      label = 'Strong';
      color = 'bg-green-500';
    } else {
      label = 'Very Strong';
      color = 'bg-emerald-600';
    }
    
    return { score, label, color };
  }, [password]);

  return (
    <div className="space-y-1" data-testid="password-strength-indicator">
      <div className="flex justify-between text-xs">
        <span className="text-slate-600">Password Strength:</span>
        <span className="font-semibold" style={{ color: strength.color.replace('bg-', '#') }} data-testid="password-strength-label">
          {strength.label}
        </span>
      </div>
      <div className="relative h-2 w-full overflow-hidden rounded-full bg-slate-200">
        <div
          className={`h-full ${strength.color} transition-all duration-300`}
          style={{ width: `${strength.score}%` }}
          data-testid="password-strength-bar"
        />
      </div>
    </div>
  );
};

export default PasswordStrengthIndicator;
