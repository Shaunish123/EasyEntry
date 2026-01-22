import { Link } from 'react-router-dom';
import { Shield, Car, Moon, Sun } from 'lucide-react';
import Hyperspeed from '../components/Hyperspeed';

export default function Landing({ darkMode, setDarkMode }) {
  return (
    <div className="min-h-screen flex flex-col relative overflow-hidden" style={{ background: '#341C67' }}>
      {/* Hyperspeed Background - Full Screen */}
      <div className="fixed inset-0 w-full h-full">
        <Hyperspeed />
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col items-center justify-center p-6 relative z-10">
        <div className="max-w-2xl w-full space-y-12 animate-in">
          
          {/* Logo & Title */}
          <div className="text-center space-y-4">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-amethyst-rose/20 mb-4">
              <Shield className="text-amethyst-gold" size={40} />
            </div>
            <h1 className="text-5xl font-bold tracking-tight text-amethyst-lavender">EasyEntry</h1>
            <p className="text-amethyst-lavender/70 text-lg">Modern Access Control System</p>
          </div>

          {/* Action Cards */}
          <div className="grid md:grid-cols-2 gap-6">
            
            {/* Guard Access Card */}
            <Link to="/guard" className="group">
              <div className="h-full p-8 rounded-2xl bg-amethyst-plum/20 backdrop-blur-md border border-amethyst-lavender/30 hover:border-amethyst-rose transition-all hover:shadow-lg">
                <div className="flex items-center justify-between mb-4">
                  <div className="p-3 rounded-xl bg-amethyst-rose/20">
                    <Shield size={24} className="text-amethyst-rose" />
                  </div>
                  <svg className="w-5 h-5 text-urban-slate group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </div>
                <h2 className="text-2xl font-bold mb-2 text-amethyst-lavender">Guard Access</h2>
                <p className="text-amethyst-lavender/70">Scan plates & QR codes</p>
              </div>
            </Link>

            {/* Admin Access Card */}
            <Link to="/admin" className="group">
              <div className="h-full p-8 rounded-2xl bg-amethyst-plum/20 backdrop-blur-md border border-amethyst-lavender/30 hover:border-amethyst-gold transition-all hover:shadow-lg">
                <div className="flex items-center justify-between mb-4">
                  <div className="p-3 rounded-xl bg-amethyst-gold/20">
                    <Car size={24} className="text-amethyst-gold" />
                  </div>
                  <svg className="w-5 h-5 text-urban-slate group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </div>
                <h2 className="text-2xl font-bold mb-2 text-amethyst-lavender">Admin Access</h2>
                <p className="text-amethyst-lavender/70">View logs & manage access</p>
              </div>
            </Link>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="p-6 text-center text-sm text-amethyst-lavender relative z-10">
        Secure • Simple • Modern
      </div>
    </div>
  );
}