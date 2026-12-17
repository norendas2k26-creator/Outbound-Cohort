import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Zap } from 'lucide-react';
import { useWorkspace } from '../lib/workspaceContext';

export function LoginPage() {
  const { login } = useWorkspace();
  const navigate = useNavigate();
  const [email, setEmail] = useState('alex@sprintpulse.io');
  const [password, setPassword] = useState('••••••••••••');

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    login(email);
    navigate('/queue');
  };

  return (
    <div className="min-h-screen bg-[#fafafa] flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white border border-zinc-200 rounded-lg shadow-sm p-6 space-y-5">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-md bg-zinc-900 text-white flex items-center justify-center">
            <Zap className="w-4 h-4" />
          </div>
          <div>
            <h1 className="text-[15px] font-semibold text-zinc-900 leading-tight">
              SprintPulse
            </h1>
            <p className="text-[11px] text-zinc-500">
              Sign in to your client workspaces
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label
              htmlFor="login-email"
              className="block text-[11px] font-medium text-zinc-600 mb-1"
            >
              Work Email
            </label>
            <input
              id="login-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-2.5 py-1.5 text-[13px] bg-white border border-zinc-200 rounded-md focus:outline-none focus:border-zinc-400"
            />
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="block text-[11px] font-medium text-zinc-600 mb-1"
            >
              Password
            </label>
            <input
              id="login-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-2.5 py-1.5 text-[13px] bg-white border border-zinc-200 rounded-md focus:outline-none focus:border-zinc-400"
            />
          </div>

          <button
            type="submit"
            className="w-full py-1.5 px-3 rounded-md bg-zinc-900 hover:bg-zinc-800 text-white text-[13px] font-medium transition-colors"
          >
            Continue to Dashboard
          </button>
        </form>

        <div className="text-[11px] text-zinc-400 text-center">
          Placeholder auth — runs with in-memory mock data
        </div>
      </div>
    </div>
  );
}
