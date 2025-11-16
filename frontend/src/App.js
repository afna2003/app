import { useState, useEffect } from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Auth from "@/components/Auth";
import Dashboard from "@/components/Dashboard";
import MasterPasswordPrompt from "@/components/MasterPasswordPrompt";
import { Toaster } from "@/components/ui/sonner";

function App() {
  const [user, setUser] = useState(null);
  const [masterPasswordVerified, setMasterPasswordVerified] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const userId = localStorage.getItem('userId');
    const email = localStorage.getItem('email');
    
    if (token && userId && email) {
      setUser({ token, userId, email });
    }
    setLoading(false);
  }, []);

  const handleLogin = (userData) => {
    localStorage.setItem('token', userData.access_token);
    localStorage.setItem('userId', userData.user_id);
    localStorage.setItem('email', userData.email);
    setUser({
      token: userData.access_token,
      userId: userData.user_id,
      email: userData.email
    });
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('userId');
    localStorage.removeItem('email');
    sessionStorage.removeItem('masterPasswordHash');
    setUser(null);
    setMasterPasswordVerified(false);
  };

  const handleMasterPasswordVerified = () => {
    setMasterPasswordVerified(true);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-blue-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="App">
      <BrowserRouter>
        <Routes>
          <Route 
            path="/auth" 
            element={!user ? <Auth onLogin={handleLogin} /> : <Navigate to="/" />} 
          />
          <Route 
            path="/" 
            element={
              user ? (
                !masterPasswordVerified ? (
                  <MasterPasswordPrompt 
                    onVerified={handleMasterPasswordVerified}
                    onLogout={handleLogout}
                  />
                ) : (
                  <Dashboard user={user} onLogout={handleLogout} />
                )
              ) : (
                <Navigate to="/auth" />
              )
            } 
          />
        </Routes>
      </BrowserRouter>
      <Toaster position="top-right" />
    </div>
  );
}

export default App;
